# ThermoFix — Yerinde Teknik Servis ve Dinamik Teknisyen Yönlendirme Portalı

İnternet Programlama dersi final projesi kapsamında geliştirilen rol tabanlı (Müşteri, Saha Teknisyeni, Admin) saha servis yönetim sistemidir.

- **Geliştirici:** Samet Bacak (2023123285)
- **Teknolojiler:** HTML5, CSS3, Bootstrap 5, Vanilla JavaScript, Node.js (Express.js), MySQL, JWT, bcryptjs

## Kurulum ve Çalıştırma
1. XAMPP üzerinden **Apache** ve **MySQL** servislerini başlatın.
2. `http://localhost/phpmyadmin` üzerinden `database/schema.sql` dosyasını içe aktarın.
3. Terminalde `cd backend && npm install && npm start` komutunu çalıştırın.
4. `frontend/index.html` dosyasını tarayıcıda açın.

## Özellikler
- JWT tabanlı kimlik doğrulama ve bcryptjs parola şifreleme
- Rol bazlı yetkilendirme (`MUSTERI`, `TEKNISYEN`, `ADMIN`)
- CRUD işlemleri: Adres, cihaz, servis talebi, dijital fiyat teklifi, yedek parça stoğu ve değerlendirme
- Parametreli SQL sorguları ile SQL Injection koruması