# Fitness Koçu

Kişiye özel haftalık antrenman planı üretir. Her antrenman sonrası verilen geri bildirime göre sonraki haftayı günceller.

- Seviye, hedef, haftalık gün sayısı, ekipman ve sakatlık kısıtlarına göre plan
- Egzersiz onay tikleri, zorluk ve ağrı geri bildirimi, serbest not
- Kayıt/giriş, SQLite veritabanı, sunucu tarafında kredi sayacı
- Açık/koyu tema, mobil uyumlu arayüz

## Çalıştırma

Node.js 22.13 veya üstü gerekir (`node:sqlite` kullanılır); yalnızca Node 26 ile denendi. Bağımlılık yoktur.

```
node server.js
```

Sonra http://127.0.0.1:3000 adresini aç. Test için:

```
node --test server.test.js
```

## Yapı

- `engine.js`: plan üretimi, kısıt filtresi, doğrulama (tarayıcı ve sunucu ortak kullanır)
- `server.js`: HTTP API, oturum, SQLite
- `index.html`: arayüz

## Sınırlar

- `llm.plan` ve `llm.revise` şu an kural motorunu saran sahte bir model; gerçek Claude çağrısı henüz yok
- HTTPS, hız sınırı, e-posta doğrulama ve parola sıfırlama yok; yalnızca yerel kullanıma uygun
- Kısıt filtreleri basit etiket eşlemesidir, tıbbi tavsiye değildir
