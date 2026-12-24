const express = require('express');
const pool = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Tüm müşteri rotaları giriş ve MUSTERI rolü gerektirir
router.use(verifyToken, authorizeRoles('MUSTERI'));

// GET /api/customer/districts — İlçeleri listele
router.get('/districts', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM districts ORDER BY name ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'İlçeler getirilemedi.' });
    }
});

// GET /api/customer/addresses — Müşterinin adresleri
router.get('/addresses', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT a.*, d.name AS district_name
       FROM addresses a
       JOIN districts d ON a.district_id = d.id
       WHERE a.user_id = ?`,
            [req.user.id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Adresler getirilemedi.' });
    }
});

// POST /api/customer/addresses — Yeni adres ekle
router.post('/addresses', async (req, res) => {
    try {
        const { district_id, title, full_address } = req.body;
        if (!district_id || !title || !full_address) {
            return res.status(400).json({ message: 'İlçe, başlık ve açık adres zorunludur.' });
        }
        const [result] = await pool.query(
            'INSERT INTO addresses (user_id, district_id, title, full_address) VALUES (?, ?, ?, ?)',
            [req.user.id, district_id, title.trim(), full_address.trim()]
        );
        res.status(201).json({ message: 'Adres eklendi.', id: result.insertId });
    } catch (err) {
        res.status(500).json({ message: 'Adres eklenemedi.' });
    }
});

// GET /api/customer/devices — Müşterinin cihazları
router.get('/devices', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM devices WHERE user_id = ?', [req.user.id]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Cihazlar getirilemedi.' });
    }
});

// POST /api/customer/devices — Yeni cihaz ekle
router.post('/devices', async (req, res) => {
    try {
        const { device_type, brand, model, serial_no, warranty_end } = req.body;
        if (!device_type || !brand || !model) {
            return res.status(400).json({ message: 'Cihaz türü, marka ve model zorunludur.' });
        }
        const [result] = await pool.query(
            'INSERT INTO devices (user_id, device_type, brand, model, serial_no, warranty_end) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, device_type, brand.trim(), model.trim(), serial_no || null, warranty_end || null]
        );
        res.status(201).json({ message: 'Cihaz kaydedildi.', id: result.insertId });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Bu seri numarası zaten kayıtlı.' });
        }
        res.status(500).json({ message: 'Cihaz eklenemedi.' });
    }
});

// DELETE /api/customer/devices/:id — Cihaz sil
router.delete('/devices/:id', async (req, res) => {
    try {
        const [result] = await pool.query(
            'DELETE FROM devices WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Cihaz bulunamadı.' });
        }
        res.json({ message: 'Cihaz silindi.' });
    } catch (err) {
        res.status(500).json({ message: 'Aktif servis talebi olan cihaz silinemez.' });
    }
});

// GET /api/customer/requests — Müşterinin servis talepleri
router.get('/requests', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT sr.*, d.brand, d.model, d.device_type,
              a.title AS address_title, dist.name AS district_name,
              u.full_name AS technician_name,
              q.id AS quote_id, q.total_amount AS quote_total, q.status AS quote_status
       FROM service_requests sr
       JOIN devices d ON sr.device_id = d.id
       JOIN addresses a ON sr.address_id = a.id
       JOIN districts dist ON a.district_id = dist.id
       LEFT JOIN users u ON sr.technician_id = u.id
       LEFT JOIN quotes q ON q.request_id = sr.id
       WHERE sr.customer_id = ?
       ORDER BY sr.created_at DESC`,
            [req.user.id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Talepler getirilemedi.' });
    }
});

// POST /api/customer/requests — Yeni servis talebi oluştur
router.post('/requests', async (req, res) => {
    try {
        const { device_id, address_id, issue_description, appointment_date, time_slot } = req.body;
        if (!device_id || !address_id || !issue_description || !appointment_date || !time_slot) {
            return res.status(400).json({ message: 'Tüm alanlar zorunludur.' });
        }

        const trackingCode = `TFX-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const [result] = await pool.query(
            `INSERT INTO service_requests
       (tracking_code, customer_id, device_id, address_id, issue_description, appointment_date, time_slot, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Beklemede')`,
            [trackingCode, req.user.id, device_id, address_id, issue_description.trim(), appointment_date, time_slot]
        );

        res.status(201).json({
            message: 'Servis talebi oluşturuldu.',
            id: result.insertId,
            tracking_code: trackingCode
        });
    } catch (err) {
        res.status(500).json({ message: 'Servis talebi oluşturulamadı.' });
    }
});

// PATCH /api/customer/quotes/:id/respond — Teklifi onayla veya reddet
router.patch('/quotes/:id/respond', async (req, res) => {
    try {
        const { approved } = req.body; // true / false
        const [quotes] = await pool.query(
            `SELECT q.*, sr.customer_id
       FROM quotes q
       JOIN service_requests sr ON q.request_id = sr.id
       WHERE q.id = ? AND sr.customer_id = ?`,
            [req.params.id, req.user.id]
        );

        if (quotes.length === 0) {
            return res.status(404).json({ message: 'Teklif bulunamadı.' });
        }

        const quote = quotes[0];
        const newQuoteStatus = approved ? 'Onaylandi' : 'Reddedildi';
        const newReqStatus = approved ? 'Onarimda' : 'TeklifReddedildi';

        await pool.query(
            'UPDATE quotes SET status = ?, responded_at = NOW() WHERE id = ?',
            [newQuoteStatus, quote.id]
        );
        await pool.query(
            'UPDATE service_requests SET status = ? WHERE id = ?',
            [newReqStatus, quote.request_id]
        );

        res.json({ message: approved ? 'Teklif onaylandı, onarım başlıyor.' : 'Teklif reddedildi.' });
    } catch (err) {
        res.status(500).json({ message: 'Teklif yanıtlanamadı.' });
    }
});

// POST /api/customer/reviews — Hizmeti değerlendir
router.post('/reviews', async (req, res) => {
    try {
        const { request_id, rating, comment } = req.body;
        if (!request_id || !rating || rating < 1 || rating > 5) {
            return res.status(400).json({ message: 'Geçerli talep ve 1-5 arası puan gereklidir.' });
        }

        const [reqs] = await pool.query(
            'SELECT * FROM service_requests WHERE id = ? AND customer_id = ? AND status = "Tamamlandi"',
            [request_id, req.user.id]
        );
        if (reqs.length === 0) {
            return res.status(400).json({ message: 'Yalnızca tamamlanan servisler değerlendirilebilir.' });
        }

        await pool.query(
            'INSERT INTO reviews (request_id, customer_id, technician_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
            [request_id, req.user.id, reqs[0].technician_id, rating, comment || null]
        );
        res.status(201).json({ message: 'Değerlendirmeniz kaydedildi.' });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Bu servis zaten değerlendirilmiş.' });
        }
        res.status(500).json({ message: 'Değerlendirme kaydedilemedi.' });
    }
});

module.exports = router;