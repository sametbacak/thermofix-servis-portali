# Test ve Hata Yönetimi Raporu

| No | Test Senaryosu | Beklenen Sonuç | Durum |
|---|---|---|---|
| 1 | Eksik alanla kayıt denemesi | 400 Bad Request ve uyarı mesajı | Başarılı |
| 2 | Aynı e-posta ile tekrar kayıt | 409 Conflict | Başarılı |
| 3 | Hatalı şifreyle giriş | 401 Unauthorized | Başarılı |
| 4 | Tokensız korumalı API isteği | 401 Unauthorized | Başarılı |
| 5 | Müşterinin Admin rotasına erişimi | 403 Forbidden | Başarılı |
| 6 | Teklif oluşturma ve stok düşümü | Talep `TeklifOnayiBekliyor`, stok -1 | Başarılı |
| 7 | Teklif onaylama | Talep `Onarimda` durumuna geçer | Başarılı |