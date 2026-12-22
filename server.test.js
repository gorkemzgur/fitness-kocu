const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('./server.js');

async function boot() {
  const server = createServer(':memory:', 'test-davet');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (method, path, body) => {
    if (path === '/api/kayit') body = { davet: 'test-davet', ...body };
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) }, body: body && JSON.stringify(body) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  return { server, call, cookie: () => cookie, clear: () => { cookie = ''; } };
}
const profile = { lvl: 1, goal: 'gain', days: 3, eq: 1, limits: ['bel', 'ayakta ağır'] };

test('kayıt, plan, geri bildirim, sonraki hafta ve kredi', async () => {
  const { server, call, clear } = await boot();
  try {
    assert.equal((await call('GET', '/api/durum')).status, 401);
    assert.equal((await call('POST', '/api/kayit', { eposta: 'a@b.co', parola: 'kisa' })).status, 400);
    assert.equal((await call('POST', '/api/kayit', { eposta: 'a@b.co', parola: 'uzunparola1' })).status, 201);
    assert.equal((await call('POST', '/api/kayit', { eposta: 'a@b.co', parola: 'uzunparola1' })).status, 409);

    assert.equal((await call('POST', '/api/plan', { profile: { ...profile, days: 9 } })).status, 400);
    const p = await call('POST', '/api/plan', { profile });
    assert.equal(p.status, 201);
    assert.equal(p.body.kredi, 4);
    const S = p.body.S;
    assert.equal(S.weeks.length, 1);
    // kısıt sunucuda da uygulanıyor
    const ids = S.weeks[0].days.flatMap(d => d.ex.map(x => x.id));
    const { byId } = require('./engine.js');
    assert.ok(ids.every(id => !byId[id].reg.some(r => profile.limits.includes(r))));
    assert.equal((await call('POST', '/api/plan', { profile })).status, 409);

    // geri bildirimsiz hafta geçişi reddedilir
    assert.equal((await call('POST', '/api/hafta/sonraki')).status, 400);

    // geçersiz geri bildirim ve yapı oynama reddedilir
    S.weeks[0].days[0].fb = { status: 'done', rate: 9, pain: [], note: '' };
    assert.equal((await call('PUT', '/api/durum', S)).status, 400);
    assert.equal((await call('PUT', '/api/durum', { weeks: [...S.weeks, S.weeks[0]] })).status, 400);

    S.weeks[0].days[0].fb = { status: 'done', rate: 1, pain: ['omuz'], note: 'Göğüs günü çok zorladı' };
    S.weeks[0].days[0].ex[0].done = true;
    assert.equal((await call('PUT', '/api/durum', S)).status, 200);

    const n = await call('POST', '/api/hafta/sonraki');
    assert.equal(n.status, 201);
    assert.equal(n.body.kredi, 3);
    assert.equal(n.body.S.weeks.length, 2);
    assert.equal(n.body.S.weeks[0].days[0].fb.rate, 1);     // geçmiş saklanıyor
    assert.ok(n.body.S.weeks[1].log.length > 0);

    // kredi sunucuda: tüm krediyi bitir
    for (let k = 0; k < 3; k++) {
      const cur = (await call('GET', '/api/durum')).body.S;
      cur.weeks.at(-1).days[0].fb = { status: 'done', rate: 2, pain: [], note: '' };
      await call('PUT', '/api/durum', cur);
      assert.equal((await call('POST', '/api/hafta/sonraki')).status, 201);
    }
    const cur = (await call('GET', '/api/durum')).body;
    assert.equal(cur.kredi, 0);
    cur.S.weeks.at(-1).days[0].fb = { status: 'done', rate: 2, pain: [], note: '' };
    await call('PUT', '/api/durum', cur.S);
    assert.equal((await call('POST', '/api/hafta/sonraki')).status, 402);

    // çıkış ve yeniden giriş, başka kullanıcı veriyi göremez
    await call('POST', '/api/cikis');
    assert.equal((await call('GET', '/api/durum')).status, 401);
    clear();
    assert.equal((await call('POST', '/api/giris', { eposta: 'a@b.co', parola: 'yanlis-parola' })).status, 401);
    assert.equal((await call('POST', '/api/giris', { eposta: 'a@b.co', parola: 'uzunparola1' })).status, 200);
    assert.equal((await call('GET', '/api/durum')).body.kredi, 0);
    clear();
    await call('POST', '/api/kayit', { eposta: 'c@d.co', parola: 'uzunparola2' });
    assert.equal((await call('GET', '/api/durum')).body.S, null);
  } finally { server.close(); }
});

test('bozuk gövde 500 değil 400 döner', async () => {
  const { server, call } = await boot();
  const raw = async (path, body) => (await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).status;
  try {
    for (const body of ['null', '[]', '5', '"x"']) {
      assert.equal(await raw('/api/kayit', body), 400);
      assert.equal(await raw('/api/giris', body), 400);
    }
    await call('POST', '/api/kayit', { eposta: 'a@b.co', parola: 'uzunparola1' });
    await call('POST', '/api/plan', { profile: { lvl: 0, goal: 'lose', days: 2, eq: 0, limits: [] } });
    const S = (await call('GET', '/api/durum')).body.S;
    S.weeks[0].days[0].ex[0] = null;
    assert.equal((await call('PUT', '/api/durum', S)).status, 400);
    assert.equal((await call('PUT', '/api/durum', null)).status, 400);
  } finally { server.close(); }
});

test('giriş denemeleri sınırlanır ve güvenlik başlıkları vardır', async () => {
  const { server, call } = await boot();
  try {
    await call('POST', '/api/kayit', { eposta: 'a@b.co', parola: 'uzunparola1' });
    for (let k = 0; k < 10; k++) assert.equal((await call('POST', '/api/giris', { eposta: 'a@b.co', parola: 'yanlis-parola' + k })).status, 401);
    assert.equal((await call('POST', '/api/giris', { eposta: 'a@b.co', parola: 'uzunparola1' })).status, 429);   // doğru parola bile engelli
    const r = await fetch(`http://127.0.0.1:${server.address().port}/`);
    assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    for (const [path, body, code] of [['kayit', { eposta: 'e@f.co', parola: 'uzunparola1', davet: 'test-davet' }, 201], ['giris', { eposta: 'e@f.co', parola: 'uzunparola1' }, 200], ['cikis', {}, 200]]) {
      const c = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      assert.equal(c.status, code);
      assert.match(c.headers.get('set-cookie'), /^oturum=.*; HttpOnly; Secure; SameSite=Lax/);
    }
  } finally { server.close(); }
});

test('aşırı uzun e-posta sunucuyu kilitlemez', async () => {
  const { server, call } = await boot();
  try {
    const eposta = 'a@' + '.'.repeat(100000) + '@', t = Date.now();
    assert.equal((await call('POST', '/api/kayit', { eposta, parola: 'uzunparola1' })).status, 400);
    assert.equal((await call('POST', '/api/giris', { eposta, parola: 'uzunparola1' })).status, 400);
    assert.ok(Date.now() - t < 1000);
  } finally { server.close(); }
});

test('JSON olmayan POST reddedilir, plan silinmez', async () => {
  const { server, call, cookie } = await boot();
  try {
    await call('POST', '/api/kayit', { eposta: 'a@b.co', parola: 'uzunparola1' });
    await call('POST', '/api/plan', { profile });
    for (const path of ['/api/sifirla', '/api/hafta/sonraki', '/api/cikis'])
      for (const type of ['application/x-www-form-urlencoded', 'text/plain'])
        assert.equal((await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method: 'POST', headers: { 'Content-Type': type, Cookie: cookie() }, body: 'x=1' })).status, 415);
    assert.ok((await call('GET', '/api/durum')).body.S);
    assert.equal((await call('POST', '/api/sifirla')).status, 200);
    assert.equal((await call('GET', '/api/durum')).body.S, null);
  } finally { server.close(); }
});

test('giriş sınırı hesap ve IP bazında ayrı işler', async () => {
  const { server, call } = await boot();
  const login = async (eposta, parola, xff) => (await fetch(`http://127.0.0.1:${server.address().port}/api/giris`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': xff }, body: JSON.stringify({ eposta, parola }) })).status;
  const old = process.env.PROXY;
  try {
    await call('POST', '/api/kayit', { eposta: 'a@b.co', parola: 'uzunparola1' });
    await call('POST', '/api/kayit', { eposta: 'c@d.co', parola: 'uzunparola2' });
    // PROXY yokken başlık yok sayılır: IP değiştirmiş gibi yapmak sınırı aşmaz
    delete process.env.PROXY;
    for (let k = 0; k < 10; k++) assert.equal(await login('a@b.co', 'yanlis', '1.1.1.' + k), 401);
    assert.equal(await login('a@b.co', 'uzunparola1', '1.1.1.99'), 429);
    assert.equal(await login('c@d.co', 'uzunparola2', '1.1.1.99'), 200);   // diğer hesap etkilenmez
    // PROXY varken son değer geçerli; tek hesaba birçok IP'den deneme 50'de durur (10'u yukarıda)
    process.env.PROXY = '1';
    assert.equal(await login('a@b.co', 'uzunparola1', '9.9.9.9, 2.2.2.0'), 200);
    for (let k = 0; k < 40; k++) assert.equal(await login('a@b.co', 'yanlis', `9.9.9.${k}, 2.2.2.${k % 4}`), 401);
    assert.equal(await login('a@b.co', 'uzunparola1', '3.3.3.3'), 429);
    // tek IP'den farklı hesaplara deneme de 50'de durur
    for (let k = 0; k < 50; k++) assert.equal(await login(`yok${k}@b.co`, 'yanlis', '4.4.4.4'), 401);
    assert.equal(await login('c@d.co', 'uzunparola2', '4.4.4.4'), 429);
  } finally { if (old === undefined) delete process.env.PROXY; else process.env.PROXY = old; server.close(); }
});

test('başarılı girişler de IP sınırına sayılır', async () => {
  const { server, call } = await boot();
  const u = { eposta: 'a@b.co', parola: 'uzunparola1' };
  try {
    await call('POST', '/api/kayit', u);
    for (let k = 0; k < 50; k++) assert.equal((await call('POST', '/api/giris', u)).status, 200);
    assert.equal((await call('POST', '/api/giris', u)).status, 429);
    assert.equal((await call('GET', '/api/durum')).status, 200);   // açık oturum etkilenmez
  } finally { server.close(); }
});

test('davet kodu olmadan kayıt yapılamaz', async () => {
  const { server, call } = await boot();
  const u = { eposta: 'a@b.co', parola: 'uzunparola1' };
  try {
    for (const davet of [undefined, null, '', 'yanlis', ['test-davet']]) assert.equal((await call('POST', '/api/kayit', { ...u, davet })).status, 403);
    assert.equal((await call('POST', '/api/giris', u)).status, 401);   // hesap oluşmadı
    assert.equal((await call('POST', '/api/kayit', u)).status, 201);
    assert.equal((await call('POST', '/api/kayit', { ...u, davet: 'yanlis' })).status, 403);   // 409 ile kayıtlı adres belli olmaz
  } finally { server.close(); }
  const kapali = createServer(':memory:');
  await new Promise(r => kapali.listen(0, '127.0.0.1', r));
  try {
    for (const davet of [undefined, '', 'undefined'])
      assert.equal((await fetch(`http://127.0.0.1:${kapali.address().port}/api/kayit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...u, davet }) })).status, 403);
  } finally { kapali.close(); }
});
