const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('./server.js');

async function boot() {
  const server = createServer(':memory:');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) }, body: body && JSON.stringify(body) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  return { server, call, clear: () => { cookie = ''; } };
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
  } finally { server.close(); }
});
