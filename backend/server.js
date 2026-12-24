const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const techRoutes = require('./routes/techRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Sağlık kontrolü
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', service: 'ThermoFix API' });
});

// Rotalar
app.use('/api/auth', authRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/technician', techRoutes);
app.use('/api/admin', adminRoutes);

// 404 Yakalayıcı
app.use((req, res) => {
    res.status(404).json({ message: 'İstenen API uç noktası bulunamadı.' });
});

app.listen(PORT, () => {
    console.log(`ThermoFix backend http://localhost:${PORT} adresinde çalışıyor.`);
});