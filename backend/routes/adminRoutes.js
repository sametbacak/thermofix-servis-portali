const express = require('express');
const pool = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.use(verifyToken, authorizeRoles('ADMIN'));

// GET /api/admin/requests — Tüm servis talepleri
router.get('/requests', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT sr.*, c.full_name AS customer_name, t.full_name AS technician_name,
              d.device_type, d.brand, d.model, dist.name AS district_name
       FROM service_requests sr
       JOIN users c ON sr.customer_id = c.id
       LEFT JOIN users t ON sr.technician_id = t.id
       JOIN devices d ON sr.device_id = d.id
       JOIN addresses a ON sr.address_id = a.id
       JOIN districts dist ON a.district_id = dist.id
       ORDER BY sr.created_at DESC`
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Talepler getirilemedi.' });
    }
});

// GET /api/admin/technicians — Tüm teknisyenler
router.get('/technicians', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT u.id, u.full_name, u.email, u.phone,
              tp.specialty, tp.status, tp.rating, dist.name AS district_name
       FROM users u
       JOIN technician_profiles tp ON tp.user_id = u.id
       JOIN districts dist ON tp.district_id = dist.id
       WHERE u.role = 'TEKNISYEN'`
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Teknisyenler getirilemedi.' });
    }
});

// PATCH /api/admin/requests/:id/assign — Talebe teknisyen ata
router.patch('/requests/:id/assign', async (req, res) => {
    try {
        const { technician_id } = req.body;
        if (!technician_id) {
            return res.status(400).json({ message: 'Teknisyen seçimi zorunludur.' });
        }
        const [result] = await pool.query(
            'UPDATE service_requests SET technician_id = ?, status = "Atandi" WHERE id = ?',
            [technician_id, req.params.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Talep bulunamadı.' });
        }
        res.json({ message: 'Teknisyen başarıyla atandı.' });
    } catch (err) {
        res.status(500).json({ message: 'Atama yapılamadı.' });
    }
});

// GET /api/admin/parts — Stok listesi
router.get('/parts', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM spare_parts ORDER BY name ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Stok getirilemedi.' });
    }
});

// PATCH /api/admin/parts/:id — Parça stoğu güncelle
router.patch('/parts/:id', async (req, res) => {
    try {
        const { stock_qty, unit_price } = req.body;
        await pool.query(
            'UPDATE spare_parts SET stock_qty = COALESCE(?, stock_qty), unit_price = COALESCE(?, unit_price) WHERE id = ?',
            [stock_qty, unit_price, req.params.id]
        );
        res.json({ message: 'Parça güncellendi.' });
    } catch (err) {
        res.status(500).json({ message: 'Parça güncellenemedi.' });
    }
});

// GET /api/admin/stats — Özet istatistikler
router.get('/stats', async (req, res) => {
    try {
        const [[total]] = await pool.query('SELECT COUNT(*) AS count FROM service_requests');
        const [[pending]] = await pool.query('SELECT COUNT(*) AS count FROM service_requests WHERE status = "Beklemede"');
        const [[completed]] = await pool.query('SELECT COUNT(*) AS count FROM service_requests WHERE status = "Tamamlandi"');
        const [[techs]] = await pool.query('SELECT COUNT(*) AS count FROM users WHERE role = "TEKNISYEN"');

        res.json({
            total_requests: total.count,
            pending_requests: pending.count,
            completed_requests: completed.count,
            total_technicians: techs.count
        });
    } catch (err) {
        res.status(500).json({ message: 'İstatistikler getirilemedi.' });
    }
});

module.exports = router;