// Fitness Koçu sunucusu: bağımlılık yok (node:http, node:sqlite, node:crypto).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const E = require('./engine.js');

const START_CREDITS = 5, SESSION_DAYS = 30;

// davet: kayıt için gereken kod; verilmezse kayıt kapalıdır.
function createServer(dbFile = path.join(__dirname, 'data', 'fitness.db'), davet) {
  if (dbFile !== ':memory:') fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  const db = new DatabaseSync(dbFile);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS kullanicilar (id INTEGER PRIMARY KEY, eposta TEXT UNIQUE NOT NULL, parola TEXT NOT NULL, kredi INTEGER NOT NULL DEFAULT ${START_CREDITS});
    CREATE TABLE IF NOT EXISTS oturumlar (jeton TEXT PRIMARY KEY, kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE, bitis INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS antrenman_planlari (id INTEGER PRIMARY KEY, kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE, profil TEXT NOT NULL, kacinilan TEXT NOT NULL DEFAULT '[]');
    CREATE TABLE IF NOT EXISTS antrenman_haftalari (plan_id INTEGER NOT NULL REFERENCES antrenman_planlari(id) ON DELETE CASCADE, n INTEGER NOT NULL, meta TEXT NOT NULL, PRIMARY KEY (plan_id, n));
    CREATE TABLE IF NOT EXISTS antrenman_gunlukleri (plan_id INTEGER NOT NULL, n INTEGER NOT NULL, gun_no INTEGER NOT NULL, veri TEXT NOT NULL, PRIMARY KEY (plan_id, n, gun_no), FOREIGN KEY (plan_id, n) REFERENCES antrenman_haftalari(plan_id, n) ON DELETE CASCADE);
  `);

  const q = {
    userByEmail: db.prepare('SELECT * FROM kullanicilar WHERE eposta = ?'),
    userById: db.prepare('SELECT id, eposta, kredi FROM kullanicilar WHERE id = ?'),
    addUser: db.prepare('INSERT INTO kullanicilar (eposta, parola) VALUES (?, ?)'),
    addSession: db.prepare('INSERT INTO oturumlar (jeton, kullanici_id, bitis) VALUES (?, ?, ?)'),
    sessionUser: db.prepare('SELECT kullanici_id FROM oturumlar WHERE jeton = ? AND bitis > ?'),
    delSession: db.prepare('DELETE FROM oturumlar WHERE jeton = ?'),
    spend: db.prepare('UPDATE kullanicilar SET kredi = kredi - 1 WHERE id = ? AND kredi > 0'),
    plan: db.prepare('SELECT * FROM antrenman_planlari WHERE kullanici_id = ?'),
    addPlan: db.prepare('INSERT INTO antrenman_planlari (kullanici_id, profil) VALUES (?, ?)'),
    delPlan: db.prepare('DELETE FROM antrenman_planlari WHERE kullanici_id = ?'),
    setAvoid: db.prepare('UPDATE antrenman_planlari SET kacinilan = ? WHERE id = ?'),
    weeks: db.prepare('SELECT n, meta FROM antrenman_haftalari WHERE plan_id = ? ORDER BY n'),
    addWeek: db.prepare('INSERT INTO antrenman_haftalari (plan_id, n, meta) VALUES (?, ?, ?)'),
    days: db.prepare('SELECT gun_no, veri FROM antrenman_gunlukleri WHERE plan_id = ? AND n = ? ORDER BY gun_no'),
    addDay: db.prepare('INSERT INTO antrenman_gunlukleri (plan_id, n, gun_no, veri) VALUES (?, ?, ?, ?)'),
    setDay: db.prepare('UPDATE antrenman_gunlukleri SET veri = ? WHERE plan_id = ? AND n = ? AND gun_no = ?'),
  };

  const tx = fn => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

  // ---- veri <-> istemcinin kullandığı S biçimi ----
  function loadState(userId) {
    const p = q.plan.get(userId);
    if (!p) return null;
    const weeks = q.weeks.all(p.id).map(w => ({
      n: w.n, ...JSON.parse(w.meta),
      days: q.days.all(p.id, w.n).map(d => JSON.parse(d.veri)),
    }));
    return { id: p.id, S: { profile: JSON.parse(p.profil), avoid: JSON.parse(p.kacinilan), weeks } };
  }
  function saveWeek(planId, w) {
    const { n, days, ...meta } = w;
    q.addWeek.run(planId, n, JSON.stringify(meta));
    days.forEach((d, i) => q.addDay.run(planId, n, i, JSON.stringify(d)));
  }

  // ---- doğrulama (güven sınırı) ----
  const isInt = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  function cleanProfile(p) {
    if (!p || !isInt(p.lvl, 0, 2) || !['lose', 'gain'].includes(p.goal) || !isInt(p.days, 2, 6) || !isInt(p.eq, 0, 2)) return null;
    const limits = Array.isArray(p.limits) ? [...new Set(p.limits)] : [];
    if (!limits.every(l => E.LIMITS.includes(l))) return null;
    return { lvl: p.lvl, goal: p.goal, days: p.days, eq: p.eq, limits };
  }
  function cleanFb(fb) {
    if (fb === null) return null;
    if (fb && fb.status === 'skip') return { status: 'skip' };
    if (fb && fb.status === 'done' && isInt(fb.rate, 1, 4) && Array.isArray(fb.pain) && fb.pain.every(r => E.REGIONS.includes(r)) && typeof fb.note === 'string')
      return { status: 'done', rate: fb.rate, pain: [...new Set(fb.pain)], note: fb.note.slice(0, 500) };
    throw new HttpError(400, 'Geçersiz geri bildirim');
  }

  function cleanMail(x) {
    const mail = typeof x === 'string' ? x.trim().toLowerCase() : '';
    if (mail.length > 254) throw new HttpError(400, 'E-posta çok uzun');   // kayıttaki regex uzun girdide karesel yavaşlar
    return mail;
  }

  // ---- parola ve oturum ----
  const hashPw = pw => { const salt = crypto.randomBytes(16); return salt.toString('hex') + ':' + crypto.scryptSync(pw, salt, 64).toString('hex'); };
  const checkPw = (pw, stored) => {
    const [salt, hash] = stored.split(':');
    const h = crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 64);
    return crypto.timingSafeEqual(h, Buffer.from(hash, 'hex'));
  };
  const tokenHash = t => crypto.createHash('sha256').update(t).digest('hex');
  function startSession(res, userId) {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('DELETE FROM oturumlar WHERE bitis < ?').run(Date.now());
    q.addSession.run(tokenHash(token), userId, Date.now() + SESSION_DAYS * 864e5);
    // Secure her zaman açık: Chrome ve Firefox bunu http://127.0.0.1 üzerinde de kabul eder
    res.setHeader('Set-Cookie', `oturum=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}`);
  }
  const cookieToken = req => (/(?:^|;\s*)oturum=([0-9a-f]{64})/.exec(req.headers.cookie || '') || [])[1];
  const currentUser = req => {
    const t = cookieToken(req);
    const s = t && q.sessionUser.get(tokenHash(t), Date.now());
    return s ? q.userById.get(s.kullanici_id) : null;
  };

  // shortcut: bellekte, süreç yeniden başlayınca sıfırlanır; çok sunuculu yayında paylaşılan depo gerekir
  const buckets = new Map();
  const tooMany = (key, max) => { const b = buckets.get(key); return !!b && b.reset > Date.now() && b.n >= max; };
  const hit = (key, windowMs) => {
    const now = Date.now();
    for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
    const b = buckets.get(key); if (b) b.n++; else buckets.set(key, { n: 1, reset: now + windowMs });
  };
  const DUMMY = hashPw('zamanlama-icin-sahte-parola');
  // PROXY yalnızca tek bir güvenilir proxy arkasında açılmalı: son X-Forwarded-For değerini o proxy yazar, öncekiler sahte olabilir.
  const ip = req => (process.env.PROXY && (req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress || '?';

  class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
  const SEC = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' };
  const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'";
  const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...SEC }); res.end(JSON.stringify(body)); };
  const readJson = req => new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 1e6) { reject(new HttpError(413, 'Çok büyük')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { let o; try { o = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return reject(new HttpError(400, 'Geçersiz JSON')); }
      if (!o || typeof o !== 'object' || Array.isArray(o)) return reject(new HttpError(400, 'JSON nesnesi bekleniyor'));
      resolve(o); });
  });

  // ---- uç noktalar ----
  const routes = {
    'POST /api/kayit': async (req, res) => {
      const { eposta, parola, davet: kod } = await readJson(req);
      if (tooMany('kayit:' + ip(req), 10)) throw new HttpError(429, 'Çok fazla deneme, sonra tekrar dene');
      hit('kayit:' + ip(req), 3600e3);
      // e-posta kontrolünden önce: kodu bilmeyen, hangi adresin kayıtlı olduğunu da öğrenemez
      if (!davet || typeof kod !== 'string' || tokenHash(kod) !== tokenHash(davet)) throw new HttpError(403, 'Davet kodu geçersiz');
      const mail = cleanMail(eposta);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) || typeof parola !== 'string' || parola.length < 8) throw new HttpError(400, 'Geçerli e-posta ve en az 8 karakterlik parola gerekli');
      if (q.userByEmail.get(mail)) throw new HttpError(409, 'Bu e-posta zaten kayıtlı');
      const id = Number(q.addUser.run(mail, hashPw(parola)).lastInsertRowid);
      startSession(res, id);
      send(res, 201, { eposta: mail, kredi: START_CREDITS });
    },
    'POST /api/giris': async (req, res) => {
      const { eposta, parola } = await readJson(req);
      const mail = cleanMail(eposta), addr = ip(req);
      // aynı IP'den tek hesaba yanlış, IP'nin toplam (başarılı dahil) ve hesaba tüm IP'lerden gelen yanlış denemeler
      const limits = [['giris:' + addr + ' ' + mail, 10], ['giris:' + addr, 50], ['hesap:' + mail, 50]];
      if (limits.some(([key, max]) => tooMany(key, max))) throw new HttpError(429, 'Çok fazla deneme, 15 dakika sonra tekrar dene');
      const u = q.userByEmail.get(mail);
      const ok = checkPw(typeof parola === 'string' ? parola : '', u ? u.parola : DUMMY);   // kullanıcı yokken de aynı süre harcanır
      if (!u || !ok) { limits.forEach(([key]) => hit(key, 900e3)); throw new HttpError(401, 'E-posta veya parola hatalı'); }
      hit('giris:' + addr, 900e3);   // scryptSync her girişte sunucuyu durdurur; asenkron yapılırsa sayaç hash'ten önce artmalı
      startSession(res, u.id);
      send(res, 200, { eposta: u.eposta, kredi: u.kredi });
    },
    'POST /api/cikis': async (req, res) => {
      const t = cookieToken(req); if (t) q.delSession.run(tokenHash(t));
      res.setHeader('Set-Cookie', 'oturum=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
      send(res, 200, {});
    },
    'GET /api/durum': async (req, res, u) => { const s = loadState(u.id); send(res, 200, { eposta: u.eposta, kredi: u.kredi, S: s && s.S }); },
    'POST /api/plan': async (req, res, u) => {
      const profile = cleanProfile((await readJson(req)).profile);
      if (!profile) throw new HttpError(400, 'Geçersiz profil');
      if (q.plan.get(u.id)) throw new HttpError(409, 'Zaten bir planın var');
      tx(() => {
        if (!q.spend.run(u.id).changes) throw new HttpError(402, 'Kredin bitti');
        const planId = Number(q.addPlan.run(u.id, JSON.stringify(profile)).lastInsertRowid);
        saveWeek(planId, E.ask(() => E.llm.plan(profile), () => E.buildWeek(profile, 1, profile.limits), profile, profile.limits, 1));
      });
      const s = loadState(u.id); send(res, 201, { kredi: q.userById.get(u.id).kredi, S: s.S });
    },
    'PUT /api/durum': async (req, res, u) => {
      // Yalnızca tik ve geri bildirim alanları kabul edilir; hafta/plan değişikliği sunucuya aittir.
      const body = await readJson(req), cur = loadState(u.id);
      if (!cur) throw new HttpError(404, 'Plan yok');
      if (!Array.isArray(body.weeks) || body.weeks.length !== cur.S.weeks.length) throw new HttpError(400, 'Hafta sayısı uyuşmuyor');
      tx(() => cur.S.weeks.forEach((w, i) => w.days.forEach((d, j) => {
        const bd = body.weeks[i] && body.weeks[i].days && body.weeks[i].days[j];
        if (!bd || !Array.isArray(bd.ex) || bd.ex.length !== d.ex.length || !bd.ex.every(e => e && typeof e === 'object')) throw new HttpError(400, 'Gün yapısı uyuşmuyor');
        d.ex.forEach((x, k) => { x.done = !!bd.ex[k].done; });
        d.fb = cleanFb(bd.fb === undefined ? null : bd.fb);
        q.setDay.run(JSON.stringify(d), cur.id, w.n, j);
      })));
      send(res, 200, {});
    },
    'POST /api/hafta/sonraki': async (req, res, u) => {
      const cur = loadState(u.id);
      if (!cur) throw new HttpError(404, 'Plan yok');
      const { S } = cur, last = S.weeks[S.weeks.length - 1];
      if (!last.days.some(d => d.fb && d.fb.status === 'done')) throw new HttpError(400, 'Önce en az bir antrenmanı tamamla');
      tx(() => {
        if (!q.spend.run(u.id).changes) throw new HttpError(402, 'Kredin bitti');
        const w = E.ask(() => E.llm.revise(S), () => E.nextWeek(S), S.profile, [...S.profile.limits, ...S.avoid], last.n + 1, last);
        saveWeek(cur.id, w);
        q.setAvoid.run(JSON.stringify(S.avoid), cur.id);
      });
      const s = loadState(u.id); send(res, 201, { kredi: q.userById.get(u.id).kredi, S: s.S });
    },
    'POST /api/sifirla': async (req, res, u) => { q.delPlan.run(u.id); send(res, 200, {}); },
  };
  const open = new Set(['POST /api/kayit', 'POST /api/giris', 'POST /api/cikis']);
  const files = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/engine.js': ['engine.js', 'text/javascript; charset=utf-8'] };

  const server = http.createServer(async (req, res) => {
    try {
      const url = req.url.split('?')[0], key = req.method + ' ' + url;
      if (req.method === 'GET' && files[url]) {
        res.writeHead(200, { 'Content-Type': files[url][1], ...SEC, ...(url !== '/engine.js' && { 'Content-Security-Policy': CSP }) });
        return res.end(fs.readFileSync(path.join(__dirname, files[url][0])));
      }
      const h = routes[key];
      if (!h) throw new HttpError(404, 'Bulunamadı');
      // CSRF: başka kaynaktan JSON türü ön kontrol (CORS) gerektirir; gövdesiz uç noktalar da korunsun diye burada
      if (req.method !== 'GET' && !/^application\/json/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'JSON bekleniyor');
      const u = open.has(key) ? null : currentUser(req);
      if (!open.has(key) && !u) throw new HttpError(401, 'Giriş gerekli');
      await h(req, res, u);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.code, { hata: e.message });
      console.error(e); send(res, 500, { hata: 'Sunucu hatası' });
    }
  });
  server.on('close', () => db.close());
  return server;
}

module.exports = { createServer };

if (require.main === module) {
  const port = +process.env.PORT || 3000;
  const davet = process.env.DAVET_KODU || crypto.randomBytes(9).toString('base64url');
  createServer(undefined, davet).listen(port, '127.0.0.1', () => {
    console.log(`http://127.0.0.1:${port}`);
    if (!process.env.DAVET_KODU) console.log(`Davet kodu (bu çalıştırma için): ${davet}`);
  });
}
