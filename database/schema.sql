CREATE DATABASE IF NOT EXISTS thermofix_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE thermofix_db;

-- 1. İlçeler (Hizmet Bölgeleri)
CREATE TABLE districts (
                           id INT AUTO_INCREMENT PRIMARY KEY,
                           name VARCHAR(100) NOT NULL UNIQUE
);

-- 2. Kullanıcılar (Müşteri, Teknisyen, Admin)
CREATE TABLE users (
                       id INT AUTO_INCREMENT PRIMARY KEY,
                       full_name VARCHAR(120) NOT NULL,
                       email VARCHAR(150) NOT NULL UNIQUE,
                       password_hash VARCHAR(255) NOT NULL,
                       phone VARCHAR(20),
                       role ENUM('MUSTERI', 'TEKNISYEN', 'ADMIN') NOT NULL DEFAULT 'MUSTERI',
                       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Teknisyen Profilleri
CREATE TABLE technician_profiles (
                                     id INT AUTO_INCREMENT PRIMARY KEY,
                                     user_id INT NOT NULL UNIQUE,
                                     district_id INT NOT NULL,
                                     specialty ENUM('Kombi', 'Klima', 'Beyaz Esya') NOT NULL DEFAULT 'Kombi',
                                     status ENUM('Musait', 'Sahada', 'Izinli') NOT NULL DEFAULT 'Musait',
                                     rating DECIMAL(3,2) DEFAULT 5.00,
                                     FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                                     FOREIGN KEY (district_id) REFERENCES districts(id)
);

-- 4. Müşteri Adresleri
CREATE TABLE addresses (
                           id INT AUTO_INCREMENT PRIMARY KEY,
                           user_id INT NOT NULL,
                           district_id INT NOT NULL,
                           title VARCHAR(60) NOT NULL,
                           full_address TEXT NOT NULL,
                           FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                           FOREIGN KEY (district_id) REFERENCES districts(id)
);

-- 5. Müşteri Cihazları
CREATE TABLE devices (
                         id INT AUTO_INCREMENT PRIMARY KEY,
                         user_id INT NOT NULL,
                         device_type ENUM('Kombi', 'Klima', 'Beyaz Esya') NOT NULL,
                         brand VARCHAR(60) NOT NULL,
                         model VARCHAR(80) NOT NULL,
                         serial_no VARCHAR(80) UNIQUE,
                         warranty_end DATE,
                         FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. Yedek Parça ve Stok
CREATE TABLE spare_parts (
                             id INT AUTO_INCREMENT PRIMARY KEY,
                             part_code VARCHAR(40) NOT NULL UNIQUE,
                             name VARCHAR(120) NOT NULL,
                             unit_price DECIMAL(10,2) NOT NULL,
                             stock_qty INT NOT NULL DEFAULT 0
);

-- 7. Servis Talepleri
CREATE TABLE service_requests (
                                  id INT AUTO_INCREMENT PRIMARY KEY,
                                  tracking_code VARCHAR(25) NOT NULL UNIQUE,
                                  customer_id INT NOT NULL,
                                  technician_id INT NULL,
                                  device_id INT NOT NULL,
                                  address_id INT NOT NULL,
                                  issue_description TEXT NOT NULL,
                                  appointment_date DATE NOT NULL,
                                  time_slot ENUM('09:00-12:00', '13:00-16:00', '16:00-19:00') NOT NULL,
                                  status ENUM('Beklemede', 'Atandi', 'Yolda', 'Adreste', 'TeklifOnayiBekliyor', 'Onarimda', 'TeklifReddedildi', 'Tamamlandi', 'Iptal') NOT NULL DEFAULT 'Beklemede',
                                  result_note TEXT NULL,
                                  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                                  FOREIGN KEY (customer_id) REFERENCES users(id),
                                  FOREIGN KEY (technician_id) REFERENCES users(id),
                                  FOREIGN KEY (device_id) REFERENCES devices(id),
                                  FOREIGN KEY (address_id) REFERENCES addresses(id)
);

-- 8. Dijital Fiyat Teklifleri
CREATE TABLE quotes (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        request_id INT NOT NULL,
                        technician_id INT NOT NULL,
                        labor_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                        parts_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                        total_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                        status ENUM('Bekliyor', 'Onaylandi', 'Reddedildi') NOT NULL DEFAULT 'Bekliyor',
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        responded_at TIMESTAMP NULL,
                        FOREIGN KEY (request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
                        FOREIGN KEY (technician_id) REFERENCES users(id)
);

-- 9. Teklif Parça Kalemleri
CREATE TABLE quote_items (
                             id INT AUTO_INCREMENT PRIMARY KEY,
                             quote_id INT NOT NULL,
                             part_id INT NOT NULL,
                             quantity INT NOT NULL DEFAULT 1,
                             unit_price DECIMAL(10,2) NOT NULL,
                             FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE,
                             FOREIGN KEY (part_id) REFERENCES spare_parts(id)
);

-- 10. Değerlendirmeler
CREATE TABLE reviews (
                         id INT AUTO_INCREMENT PRIMARY KEY,
                         request_id INT NOT NULL UNIQUE,
                         customer_id INT NOT NULL,
                         technician_id INT NOT NULL,
                         rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
                         comment TEXT,
                         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                         FOREIGN KEY (request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
                         FOREIGN KEY (customer_id) REFERENCES users(id),
                         FOREIGN KEY (technician_id) REFERENCES users(id)
);

-- ==========================================
-- ÖRNEK BAŞLANGIÇ VERİLERİ (SEED DATA)
-- ==========================================
INSERT INTO districts (name) VALUES
                                 ('Merkez'), ('Cumhuriyet'), ('Şarkışla'), ('Yıldızeli');

INSERT INTO spare_parts (part_code, name, unit_price, stock_qty) VALUES
                                                                     ('TFX-VANA-01', 'Üç Yollu Vana Motoru', 1450.00, 12),
                                                                     ('TFX-NTC-02', 'NTC Sıcaklık Sensörü', 380.00, 25),
                                                                     ('TFX-POMPA-03', 'Sirkülasyon Pompası', 2850.00, 6),
                                                                     ('TFX-KART-04', 'Ana Elektronik Kart', 4200.00, 4),
                                                                     ('TFX-GEN-05', 'Genleşme Tankı', 1650.00, 9);