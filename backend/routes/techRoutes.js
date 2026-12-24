const express = require('express');
const pool = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.use(verifyToken, authorizeRoles('TEKNISYEN'));

// GET /api/technician/tasks — Teknisyene atanan işler
router.get('/tasks', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT sr.*, u.full_name AS customer_name, u.phone AS customer_phone,
              d.device_type, d.brand, d.model,
              a.full_address, dist.name AS district_name,
              q.id AS quote_id, q.total_amount AS quote_total, q.status AS quote_status
       FROM service_requests sr
       JOIN users u ON sr.customer_id = u.id
       JOIN devices d ON sr.device_id = d.id
       JOIN addresses a ON sr.address_id = a.id
       JOIN districts dist ON a.district_id = dist.id
       LEFT JOIN quotes q ON q.request_id = sr.id
       WHERE sr.technician_id = ?
       ORDER BY sr.appointment_date ASC, sr.time_slot ASC`,
            [req.user.id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Görevler getirilemedi.' });
    }
});

// GET /api/technician/parts — Yedek parça kataloğu ve stok
router.get('/parts', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM spare_parts ORDER BY name ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Parçalar getirilemedi.' });
    }
});

// PATCH /api/technician/tasks/:id/status — Saha durumu güncelle
router.patch('/tasks/:id/status', async (req, res) => {
    try {
        const { status, result_note } = req.body;
        const allowed = ['Yolda', 'Adreste', 'Onarimda', 'Tamamlandi'];
        if (!allowed.includes(status)) {
            return res.status(400).json({ message: 'Geçersiz durum değeri.' });
        }

        const [result] = await pool.query(
            'UPDATE service_requests SET status = ?, result_note = COALESCE(?, result_note) WHERE id = ? AND technician_id = ?',
            [status, result_note || null, req.params.id, req.user.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'İş emri bulunamadı.' });
        }

        res.json({ message: `Durum "${status}" olarak güncellendi.` });
    } catch (err) {
        res.status(500).json({ message: 'Durum güncellenemedi.' });
    }
});

// POST /api/technician/quotes — Saha fiyat teklifi oluştur
router.post('/quotes', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        const { request_id, labor_fee, items } = req.body;
        // items: [{ part_id, quantity }]
        if (!request_id || labor_fee == null) {
            return res.status(400).json({ message: 'Talep ID ve işçilik ücreti zorunludur.' });
        }

        await conn.beginTransaction();

        let partsTotal = 0;
        const validItems = [];
        if (Array.isArray(items)) {
            for (const item of items) {
                const [partRows] = await conn.query('SELECT * FROM spare_parts WHERE id = ?', [item.part_id]);
                if (partRows.length === 0) continue;
                const part = partRows[0];
                const qty = Math.max(1, parseInt(item.quantity || 1, 10));
                partsTotal += Number(part.unit_price) * qty;
                validItems.push({ part_id: part.id, quantity: qty, unit_price: part.unit_price });
            }
        }

        const totalAmount = Number(labor_fee) + partsTotal;

        const [quoteRes] = await conn.query(
            `INSERT INTO quotes (request_id, technician_id, labor_fee, parts_total, total_amount, status)
       VALUES (?, ?, ?, ?, ?, 'Bekliyor')`,
            [request_id, req.user.id, labor_fee, partsTotal, totalAmount]
        );

        for (const vi of validItems) {
            await conn.query(
                'INSERT INTO quote_items (quote_id, part_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
                [quoteRes.insertId, vi.part_id, vi.quantity, vi.unit_price]
            );
            // Stok düşümü
            await conn.query(
                'UPDATE spare_parts SET stock_qty = GREATEST(0, stock_qty - ?) WHERE id = ?',
                [vi.quantity, vi.part_id]
            );
        }

        await conn.query(
            'UPDATE service_requests SET status = "TeklifOnayiBekliyor" WHERE id = ? AND technician_id = ?',
            [request_id, req.user.id]
        );

        await conn.commit();
        res.status(201).json({
            message: 'Teklif müşteriye gönderildi.',
            quote_id: quoteRes.insertId,
            total_amount: totalAmount
        });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ message: 'Teklif oluşturulamadı.' });
    } finally {
        conn.release();
    }
});

module.exports = router;