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

Sonra http://127.0.0.1:3000 adresini aç. Kayıt olmak için davet kodu gerekir; sunucu her açılışta rastgele bir kod üretip terminale yazar. Kalıcı bir kod için (PowerShell):

```
$env:DAVET_KODU = "uzun-ve-tahmin-edilemez-bir-kod"; node server.js
```

Kodu bilen herkes 5 kredili hesap açabilir; sızarsa değiştir. Mevcut hesapların girişi etkilenmez. Test için:

```
node --test server.test.js
```

Oturum çerezi her zaman `Secure` gönderilir: internete açarken HTTPS şarttır, düz HTTP'de giriş çalışmaz. Yerelde `http://127.0.0.1` Chrome ve Firefox'ta çalışır, Safari'de çalışmaz. Sunucunun önünde tek bir ters proxy varsa `PROXY=1` ver; hız sınırı istemci IP'sini proxy'nin `X-Forwarded-For` başlığından okur. Proxy yoksa `PROXY` verme, başlık taklit edilebilir.

## Yapı

- `engine.js`: plan üretimi, kısıt filtresi, doğrulama (tarayıcı ve sunucu ortak kullanır)
- `server.js`: HTTP API, oturum, SQLite
- `index.html`: arayüz

## Sınırlar

- `llm.plan` ve `llm.revise` şu an kural motorunu saran sahte bir model; gerçek Claude çağrısı henüz yok
- HTTPS, e-posta doğrulama ve parola sıfırlama yok, hız sınırı bellekte tutulur; yalnızca yerel kullanıma uygun
- Kısıt filtreleri basit etiket eşlemesidir, tıbbi tavsiye değildir
