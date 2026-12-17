// ---------- Egzersiz veritabanı ----------
// [id, ad, hareket, ekipman(0=vücut,1=dambıl,2=salon), seviye(0-2), hassas bölgeler, süreli?]
const EX = [
 ['sq1','Havasız Squat','squat',0,0,['diz']],
 ['sq2','Goblet Squat (dambıl)','squat',1,0,['diz','ayakta ağır']],
 ['sq3','Leg Press','squat',2,0,['diz']],
 ['sq4','Bulgar Split Squat','squat',1,1,['diz','ayakta ağır']],
 ['sq5','Barbell Sırt Squat','squat',2,1,['diz','bel','ayakta ağır']],
 ['sq6','Sıçrayarak Squat','squat',0,2,['diz','ayak bileği','bel']],
 ['lu1','Ters Lunge','lunge',0,0,['diz']],
 ['lu2','Step-up (sandalye/bank)','lunge',0,0,['diz']],
 ['lu3','Dambıllı Yürüyüş Lunge','lunge',1,1,['diz','ayakta ağır']],
 ['lu4','Dambıllı Yan Lunge','lunge',1,1,['diz','ayakta ağır']],
 ['hi1','Glute Bridge','hinge',0,0,[]],
 ['hi2','Dambıllı Romanian Deadlift','hinge',1,0,['bel','ayakta ağır']],
 ['hi3','Tek Bacak Glute Bridge','hinge',0,1,[]],
 ['hi4','Hip Thrust (barbell)','hinge',2,1,[]],
 ['hi5','Deadlift','hinge',2,2,['bel','ayakta ağır']],
 ['pu1','Diz Üstü Şınav','push',0,0,['bilek','omuz']],
 ['pu2','Dambıllı Göğüs Press (yerde)','push',1,0,['omuz']],
 ['pu3','Şınav','push',0,1,['bilek','omuz']],
 ['pu4','Bench Press (barbell)','push',2,1,['omuz']],
 ['pu5','Eğimli Dambıl Press','push',1,1,['omuz']],
 ['pu6','Ayakları Yüksekte Şınav','push',0,2,['bilek','omuz']],
 ['pl1','Superman','pull',0,0,['bel']],
 ['pl2','Dambıllı Tek Kol Row','pull',1,0,['bel']],
 ['pl3','Lat Pulldown','pull',2,0,['omuz']],
 ['pl4','Masa Altı Row (vücut ağırlığı)','pull',0,1,['omuz']],
 ['pl5','Kablo / Barbell Row','pull',2,1,['bel','ayakta ağır']],
 ['pl6','Barfiks','pull',2,2,['omuz','bilek']],
 ['sh1','Dambıllı Omuz Press','shoulder',1,0,['omuz','ayakta ağır']],
 ['sh2','Dambıllı Yan Açış','shoulder',1,0,['omuz']],
 ['sh3','Pike Şınav','shoulder',0,1,['omuz','bilek']],
 ['sh4','Face Pull (kablo)','shoulder',2,0,[]],
 ['sh5','Arka Omuz Açış (dambıl)','shoulder',1,0,[]],
 ['ar1','Dambıllı Biceps Curl','arms',1,0,['bilek','ayakta ağır']],
 ['ar2','Bank/Sandalye Dips','arms',0,1,['omuz','bilek']],
 ['ar3','Triceps Pushdown (kablo)','arms',2,0,[]],
 ['ar4','Dambıllı Triceps Extension','arms',1,0,['omuz']],
 ['co1','Plank','core',0,0,['bel','omuz'],1],
 ['co2','Dead Bug','core',0,0,[]],
 ['co3','Bisiklet Crunch','core',0,0,[]],
 ['co4','Yatarak Bacak Kaldırma','core',0,1,['bel']],
 ['co5','Yan Plank','core',0,1,['omuz','bilek'],1],
 ['co6','Russian Twist (dambıl)','core',1,1,['bel']],
 ['ca1','Jumping Jack','cardio',0,0,['ayak bileği'],1],
 ['ca2','Yüksek Diz Çekme (yerinde)','cardio',0,0,['diz'],1],
 ['ca3','Dambıl Swing','cardio',1,1,['bel','ayakta ağır'],1],
 ['ca4','Koşu Bandı / Eliptik Aralıklı','cardio',2,0,[],1],
 ['ca5','Mountain Climber','cardio',0,1,['bilek','omuz'],1],
 ['ca6','Burpee','cardio',0,2,['diz','bilek','ayak bileği','bel'],1],
].map(([id,ad,pat,eq,lvl,reg,timed])=>({id,ad,pat,eq,lvl,reg,timed:!!timed}));
const byId = Object.fromEntries(EX.map(e=>[e.id,e]));
const COMPOUND = ['squat','hinge','push','pull','lunge'];

const TPL = {
 full: ['squat','push','hinge','pull','core'],
 upper:['push','pull','shoulder','push','pull','arms','core'],
 lower:['squat','hinge','lunge','hinge','core'],
 push: ['push','push','shoulder','arms','core'],
 pull: ['pull','pull','hinge','arms','core'],
 legs: ['squat','hinge','lunge','core']
};
const SPLIT = {
 2:[['Tüm Vücut A','full'],['Tüm Vücut B','full']],
 3:[['Tüm Vücut A','full'],['Tüm Vücut B','full'],['Tüm Vücut C','full']],
 4:[['Üst Vücut A','upper'],['Alt Vücut A','lower'],['Üst Vücut B','upper'],['Alt Vücut B','lower']],
 5:[['İtiş','push'],['Çekiş','pull'],['Bacak','legs'],['Üst Vücut','upper'],['Alt Vücut','lower']],
 6:[['İtiş A','push'],['Çekiş A','pull'],['Bacak A','legs'],['İtiş B','push'],['Çekiş B','pull'],['Bacak B','legs']]
};
const LV = ['Başlangıç','Orta','İleri'], EQ = ['Sadece vücut ağırlığı','Dambıl (ev)','Tam teşekküllü salon'];
const GOAL = {lose:'Kilo verme',gain:'Kas kazanma'};
const REGIONS = ['diz','omuz','bel','bilek','ayak bileği'];
const MAX_EX = 7;  // günlük maksimum egzersiz sayısı (ürün kararı)
const LIMITS = [...REGIONS,'ayakta ağır']; // 'ayakta ağır': ayakta dambıl/barbell yüklenen hareketler
const RATES = [[1,'Çok kolaydı'],[2,'Tam uygundu'],[3,'Zordu'],[4,'Çok zordu']];

// ---------- Plan üretimi ----------
function pick(pat, p, used, avoid, hard=new Set()){
  const c = EX.filter(e=>!hard.has(e.id) && e.pat===pat && e.eq<=p.eq && e.lvl<=p.lvl && !e.reg.some(r=>avoid.includes(r)));
  if(!c.length) return null;
  const score = e => (p.lvl-e.lvl)*2 + (p.eq-e.eq)*1.5 + (used.has(e.id)?100:0);
  return c.sort((a,b)=>score(a)-score(b))[0];
}
function prescribe(e, p){
  const comp = COMPOUND.includes(e.pat), lose = p.goal==='lose';
  if(e.timed) return {sets:3, reps: e.pat==='cardio'?(lose?40:30):20+10*p.lvl, rest: e.pat==='cardio'?20:30};
  return {
    sets: comp && !lose ? (p.lvl?4:3) : 3,
    reps: lose ? (comp?12:15) : (comp?8:12),
    rest: lose ? 45 : (comp?90:60)
  };
}
function buildDay(name,t,p,used,avoid){
  const lose = p.goal==='lose';
  const slots = TPL[t].filter(x=>x!=='cardio').slice(0, MAX_EX-(lose?1:0));
  if(lose) slots.push('cardio');
  const ex = [], day = new Set();
  slots.forEach(pat=>{
    const e = pick(pat,p,used,avoid,day);
    if(!e) return;
    used.add(e.id); day.add(e.id);
    const r = prescribe(e,p);
    ex.push({id:e.id, ...r, b:r.reps});
  });
  return {name, t, ex, fb:null};
}
function buildWeek(p, n, avoid){
  const used = new Set();
  return {n, deload:false, log:[], days:SPLIT[p.days].map(([name,t])=>buildDay(name,t,p,used,avoid))};
}

// ---------- LLM katmanı ----------
// shortcut: sahte LLM, kural motorunu JSON döndüren bir "model" gibi sarar; gerçek Claude çağrısı için sadece llm.plan/llm.revise gövdesi değişir.
const TL = {full:'Tüm Vücut',upper:'Üst Vücut',lower:'Alt Vücut',push:'İtiş',pull:'Çekiş',legs:'Bacak'};
const PL = {squat:'Bacak',lunge:'Bacak',hinge:'Kalça & Arka Zincir',push:'Göğüs',pull:'Sırt',shoulder:'Omuz',arms:'Kol',core:'Karın',cardio:'Kondisyon'};
const CUE = {squat:'Dizler ayak ucunu takip etsin, göğüs dik',lunge:'Adım uzunluğunu koru, gövde dik',hinge:'Beli düz tut, hareket kalçadan başlasın',push:'Omuzları geride sabitle, kontrollü in',pull:'Kürek kemiklerini birleştirerek çek',shoulder:'Gövdeyi sabit tut, sallanma',arms:'Dirsekleri sabit tut, tam hareket aralığı',core:'Karnı sık, nefesi tutma',cardio:'Tempoyu sürdürülebilir tut'};
const GUN = {2:['Pazartesi','Perşembe'],3:['Pazartesi','Çarşamba','Cuma'],4:['Pazartesi','Salı','Perşembe','Cuma'],5:['Pazartesi','Salı','Çarşamba','Perşembe','Cuma'],6:['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi']};
const uniq = a => [...new Set(a)];
const range = (x,e) => e.timed ? `${x.reps} sn` : `${x.reps}-${x.reps+2}`;
// Model çıktı şeması (örnek JSON): haftalik_odak + gunluk_plan[]; ısınma/soğuma/not/değişiklik metni modelin işi.
function toSchema(w,p,log){
  return JSON.stringify({
    haftalik_odak: uniq(w.days.map(d=>TL[d.t])).join(' / ')+' – '+(p.goal==='lose'?'Kondisyon':'Kuvvet'),
    degisiklikler: log||w.log||[],
    gunluk_plan: w.days.map((d,i)=>{
      const pats = d.ex.map(x=>byId[x.id].pat), lower = pats.some(t=>['squat','lunge','hinge'].includes(t));
      return {
        gun: GUN[p.days][i],
        kas_grubu: uniq(pats.map(t=>PL[t])).join(' & '),
        isinma: '5 dk hafif tempo kardiyo + '+(lower?'kalça ve ayak bileği mobilitesi':'omuz ve kürek çevirme'),
        soguma: '5 dk yürüyüş + çalışılan kasları 20-30 sn esnetme',
        hareketler: d.ex.map(x=>{const e=byId[x.id];return {ad:e.ad,set:x.sets,tekrar:range(x,e),dinlenme_sn:x.rest,not:x.not||CUE[e.pat],...(x.baseSets&&{temel_set:x.baseSets})};})
      };})
  });
}
const isInt6 = v => Number.isInteger(v) && v>=1 && v<=6;
function fromSchema(json,p,n,prev){
  const o=JSON.parse(json), plan=o.gunluk_plan;
  if(!Array.isArray(plan)||plan.length!==p.days) throw new Error('gün sayısı');
  const deload = n%4===0;
  const days = plan.map((g,i)=>({name:SPLIT[p.days][i][0], t:SPLIT[p.days][i][1], gun:g.gun, kas:g.kas_grubu, isinma:g.isinma, soguma:g.soguma, fb:null,
    ex:g.hareketler.map(h=>{
      const e=EX.find(e=>e.ad===h.ad); if(!e) throw new Error('bilinmeyen hareket: '+h.ad);
      const x={id:e.id, sets:+h.set, reps:parseInt(h.tekrar), rest:+h.dinlenme_sn, b:prescribe(e,p).reps, not:h.not};
      if(deload){ const q=prev&&prev.days.flatMap(d=>d.ex).find(y=>y.id===e.id); x.baseSets=isInt6(h.temel_set)?h.temel_set:(q?(q.baseSets??q.sets):x.sets+1); }
      return x;})}));
  return {n, deload, odak:o.haftalik_odak, log:o.degisiklikler||[], days};
}
// shortcut: sahte LLM, kural motorunu şemaya uygun JSON döndüren bir "model" gibi sarar; gerçek Claude çağrısı için sadece llm.plan/llm.revise gövdesi değişir.
const llm = {
  plan:   (p) => toSchema(buildWeek(p,1,p.limits),p),
  revise: (S) => { const w=nextWeek(S); return toSchema(w,S.profile,w.log); }
};
// Model çıktısına güvenme: şema + kısıt doğrulaması. Geçersizse kural motoruna düş.
function valid(w,p,avoid){
  return w && Array.isArray(w.days) && w.days.length===p.days && w.days.every(d=>Array.isArray(d.ex) && d.ex.length>0 && d.ex.length<=MAX_EX && d.ex.every(x=>{
    const e=byId[x.id];
    return e && e.eq<=p.eq && !e.reg.some(r=>avoid.includes(r)) && x.sets>=1 && x.sets<=6 && x.reps>=5 && x.reps<=60 && x.rest>=0;
  }));
}
function ask(call, fallback, p, avoid, n, prev){
  try{ const w=fromSchema(call(),p,n,prev); if(valid(w,p,avoid)) return w; }catch(e){ console.warn('LLM çıktısı reddedildi:',e.message); }
  return fallback();
}
// Serbest metin geri bildirimi → {kas grubu: zorluk}. Örn. "Göğüs günü çok zorladı"
const MUSCLE = {göğüs:['push'],omuz:['shoulder'],sırt:['pull'],kürek:['pull'],bacak:['squat','lunge','hinge'],kol:['arms'],karın:['core']};
function noteRate(note){
  const t=(note||'').toLocaleLowerCase('tr');
  const W='[a-zçğıöşüâ]*', B='(^|[^a-zçğıöşüâ])';   // \b Türkçe harflerde çalışmaz
  const pats=Object.entries(MUSCLE).filter(([k])=>new RegExp(B+k+(k==='kol'?'(?!ay)':'')).test(t)).flatMap(([,v])=>v);
  const rate = new RegExp(`(zor|ağır)${W}\\s+değil|zorlanma|zorlamadı|hiç (zor|ağır)`).test(t)?1
    : new RegExp(`(kolay|hafif)${W}\\s+değil`).test(t)?3
    : /çok (zor|ağır)|bitti/.test(t)?4 : /zor|ağır|yordu/.test(t)?3 : /kolay|hafif/.test(t)?1 : 0;
  return pats.length&&rate ? {pats,rate} : null;
}

// ---------- Geri bildirime göre sonraki hafta ----------
const fmt = x => { const e=byId[x.id]; return `${x.sets}×${x.reps}${e.timed?' sn':''}`; };
function adapt(x, rate, p){
  const e = byId[x.id], step = e.timed?10:2, min = e.timed?15:6;
  const cap = e.timed ? 60 : p.goal==='lose' ? 20 : COMPOUND.includes(e.pat) ? 12 : 15;
  const before = fmt(x);
  if(rate===1){
    if(x.reps+step<=cap) x.reps+=step;
    else if(x.sets<5){ x.sets++; x.reps=x.b; }
  } else if(rate===3){
    if(x.reps-step>=min) x.reps-=step; else if(x.sets>2) x.sets--;
  } else if(rate===4){
    x.sets=Math.max(2,x.sets-1); x.reps=Math.max(min,x.reps-step);
  }
  const after = fmt(x);
  return before===after ? null : `${e.ad}: ${before} → ${after}`;
}
function nextWeek(S){
  const prev = S.weeks[S.weeks.length-1], p = S.profile, n = prev.n+1;
  const log = [];
  const pain = [...new Set(prev.days.flatMap(d=>d.fb&&d.fb.status==='done'?d.fb.pain:[]))];
  const limits = S.profile.limits||[];
  S.avoid = pain;                                    // ağrısız geçen hafta bölgeyi serbest bırakır
  const avoidAll = [...new Set([...limits,...pain])];
  const days = prev.days.map(d=>{
    const nd = {name:d.name, t:d.t, fb:null, ex:d.ex.map(x=>({...x, sets:x.baseSets??x.sets}))};
    nd.ex.forEach(x=>delete x.baseSets);
    const ticked = d.ex.some(x=>x.done);              // tik kullanılmışsa yapılmayan hareket ilerletilmez
    nd.ex.forEach((x,k)=>{ x.skipAdapt = ticked && !d.ex[k].done; delete x.done; });
    const fb = d.fb;
    if(!fb) return nd;
    if(fb.status==='skip'){ log.push(`${d.name}: atlandı, yük artırılmadı.`); return nd; }
    const nr = noteRate(fb.note);
    if(!prev.deload) nd.ex.forEach(x=>{ const hit=nr&&nr.pats.includes(byId[x.id].pat); if(x.skipAdapt) return; const m=adapt(x,hit?nr.rate:fb.rate,p); if(m) log.push(m+(hit?' (notundan)':'')); });
    return nd;
  });
  // ağrılı bölgeleri değiştir
  if(avoidAll.length){
    const used = new Set(days.flatMap(d=>d.ex.map(x=>x.id)));
    days.forEach(d=>{
      d.ex = d.ex.flatMap(x=>{
        const e = byId[x.id];
        if(!e.reg.some(r=>avoidAll.includes(r))) return [x];
        const alt = pick(e.pat,p,used,avoidAll,new Set(d.ex.map(y=>y.id)));
        if(alt){
          used.add(alt.id);
          const r=prescribe(alt,p);
          log.push(`${e.ad} → ${alt.ad} (${avoidAll.join(', ')} kısıtı nedeniyle)`);
          return [{id:alt.id,...r,b:r.reps}];
        }
        log.push(`${e.ad} programdan çıkarıldı (${avoidAll.join(', ')} kısıtı nedeniyle)`);
        return [];
      });
      if(d.ex.length<3){                       // gün boşalmasın: şablondan, ağrısız bölgelerle yeniden kur
        const u = new Set(days.filter(o=>o!==d).flatMap(o=>o.ex.map(x=>x.id)));
        d.ex = buildDay(d.name,d.t,p,u,avoidAll).ex;
        log.push(`${d.name}: ağrılı bölgeyi yormayacak şekilde yeniden düzenlendi.`);
      }
    });
  }
  days.forEach(d=>d.ex.forEach(x=>delete x.skipAdapt));
  const w = {n, deload:false, days, log};
  if(n%4===0){            // her 4. hafta toparlanma haftası
    w.deload = true;
    w.days.forEach(d=>d.ex.forEach(x=>{ x.baseSets=x.sets; x.sets=Math.max(2,x.sets-1); }));
    log.unshift('Toparlanma haftası: set sayıları bir azaltıldı, vücudun toparlansın.');
  }
  if(!log.length) log.push('Bu hafta değişiklik gerekmedi, aynı programa devam.');
  return w;
}


if(typeof module!=='undefined') module.exports={EX,byId,REGIONS,LIMITS,buildWeek,nextWeek,ask,llm,valid,noteRate,toSchema,fromSchema};
