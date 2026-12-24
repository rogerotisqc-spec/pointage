// « Quoi de neuf ? » : montré une fois après une mise à jour, jamais à une première installation, revu dans Réglages
const T = require('./_env');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const eq = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? '✓ ' : '✗ ') + what + ' :', JSON.stringify(got)); if(!ok) errs.push(what + ' attendu ' + JSON.stringify(want)); };
  const ctx = await b.newContext({ viewport:{width:390,height:844} });
  await ctx.addInitScript(() => { window.AndroidBridge = { getVersion: () => window.__V || '6.23', keepScreenOn(){}, setOrientation(){} }; try{ const v = sessionStorage.getItem('V'); if(v) window.__V = v; }catch(e){} });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const pop = async () => { await p.waitForTimeout(1300); const h = await p.$('#modal .mhead h2'); return h ? (await h.textContent()).trim() : null; };
  // 1. Première installation : rien
  await p.goto(T.src); eq('première installation', await pop(), null);
  eq('version notée', await p.evaluate(() => localStorage.getItem('pointage.seenVer')), '6.23');
  // 2. Utilisateur d'avant (données, pas de version notée) : 6.23 et 6.22
  await p.evaluate(() => { db.players.push({id: 'r1', name: 'Cathie', color: '#123'}); save(); localStorage.removeItem('pointage.seenVer'); });
  await p.reload(); eq('après la mise à jour', await pop(), 'Quoi de neuf ?');
  eq('versions montrées', await p.$$eval('#modal .card .hint', e => e.map(x => x.textContent)), ['Version 6.23', 'Version 6.22']);
  await p.screenshot({path: T.out('news.png')});
  await p.click('#modal [data-a=close] >> nth=1');
  // 3. Rouverte : plus rien
  await p.reload(); eq('deuxième ouverture', await pop(), null);
  // 4. Version suivante : seulement la nouvelle ligne
  await p.evaluate(() => { NEWS.unshift(['6.24', 'x']); localStorage.setItem('pointage.seenVer', '6.22'); window.__V = '6.23'; newsCheck(true); });
  eq('depuis 6.22', await p.$$eval('#modal .card .hint', e => e.map(x => x.textContent)), ['Version 6.23']);
  await p.evaluate(() => closeModal());
  // 5. Réglages → Quoi de neuf ?
  await p.evaluate(() => tab('settings')); await p.click('[data-a=news]');
  eq('depuis les réglages', (await p.textContent('#modal .mhead h2')).trim(), 'Quoi de neuf ?');
  // 5b. Nouvelle installation qui commence une partie tout de suite : jamais de fenêtre
  const p2 = await (await b.newContext({ viewport:{width:390,height:844} })).newPage(); p2.on('pageerror', e => errs.push(e.message));
  await p2.addInitScript(() => { window.AndroidBridge = { getVersion: () => '6.23', keepScreenOn(){}, setOrientation(){} }; });
  await p2.goto(T.src); await p2.click('[data-a=setup][data-t=dame]');
  for (const n of ['A', 'B', 'C']) { await p2.fill('#guestName', n); await p2.click('[data-a=addGuest]'); }
  await p2.click('[data-a=start]'); await p2.waitForTimeout(1300);
  eq('partie commencée vite', await p2.$('#modal .mhead h2'), null);
  // 6. Lien de partie en direct : pas de fenêtre
  await p.evaluate(() => { closeModal(); localStorage.setItem('pointage.seenVer', '6.21'); });
  await p.goto(T.src + '#suivre=abc.def'); await p.waitForTimeout(1300);
  eq('pas en suivi', await p.evaluate(() => localStorage.getItem('pointage.seenVer')), '6.21');
  console.log('erreurs', JSON.stringify(errs)); await b.close();
})();
