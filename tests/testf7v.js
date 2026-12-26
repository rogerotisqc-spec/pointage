// Flip 7 With a Vengeance : choix de la version, calculatrice (÷2, modificateurs négatifs, Zéro, Lucky 13), mode brutal
const T = require('./_env');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const eq = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? '✓ ' : '✗ ') + what + ' :', JSON.stringify(got)); if(!ok) errs.push(what + ' attendu ' + JSON.stringify(want)); };
  await p.goto(T.src);

  // Calculs purs
  eq('calculs', await p.evaluate(() => {
    const h = o => Object.assign({nums:[], half:false, mods:[], hit:0, bonus:false, bust:false}, o);
    return [
      f7VgPts(h({nums:[13,12,11,10,9,7], half:true, mods:[4]}), false), // 62 ÷ 2 = 31 − 4 = 27
      f7VgPts(h({nums:[3,5], half:true}), false),                       // 8 ÷ 2 = 4
      f7VgPts(h({nums:[1,2,4], half:true}), false),                     // 7 ÷ 2 = 3 (arrondi vers le bas)
      f7VgPts(h({nums:[3,2], mods:[10]}), false),                       // 5 − 10 → 0
      f7VgPts(h({nums:[1,2,3], mods:[10], bonus:true}), false),         // 0 + 15
      f7VgPts(h({nums:[0,9,8]}), false),                                // carte Zéro → 0
      f7VgPts(h({nums:[0,1,2,3,4,5,6], bonus:true}), false),            // Zéro + Flip 7 → 21 + 15
      f7VgPts(h({nums:[9], bust:true, mods:[4]}), false),               // éliminé = 0
      f7VgPts(h({nums:[3,2], mods:[10]}), true),                        // brutal : −5
      f7VgPts(h({nums:[9], bust:true, mods:[4]}), true),                // brutal, éliminé avec −4
      f7VgPts(h({nums:[10], hit:1}), true),                             // brutal : Flip 7 d'un autre, −15
      f7Dup({nums:[13,13]}, true), f7Dup({nums:[13,13,13]}, true), f7Dup({nums:[13,13]}, false), f7Dup({nums:[5,5]}, true),
      f7Flip({nums:[13,13,1,2,3,4,5]}, true), f7Flip({nums:[1,2,3,4,5,6]}, true)
    ]; }), [27, 4, 3, 0, 15, 0, 36, 0, -5, -4, -5, false, true, true, true, true, false]);

  // Choix de la version au début de la partie
  await p.evaluate(() => tab('home')); await p.click('[data-a=setup][data-t=flip7]');
  for (const n of ['Cathie', 'Roger']) { await p.fill('#guestName', n); await p.click('[data-a=addGuest]'); }
  eq('par défaut : Flip 7', await p.$eval('[data-a=setF7Ed].on', e => e.dataset.v), '0');
  await p.click('[data-a=setF7Ed][data-v="1"]');
  eq('case brutal visible', await p.$$eval('#o-f7brutal', e => e.length), 1);
  await p.screenshot({path: T.out('f7v-setup.png')});
  await p.click('[data-a=start]');
  eq('options', await p.evaluate(() => [curGame().opts.vg, curGame().opts.brutal, gameName(curGame()), curGame().opts.target]), [true, false, 'Flip 7 Vengeance', 200]);
  eq('version gardée', await p.evaluate(() => db.f7Vg), true);

  // Saisie avec la calculatrice
  await p.click('[data-a=addRound]');
  const k = await p.$$eval('.calc-t', e => e.map(x => x.dataset.k));
  await p.click(`.calc-t[data-k="${k[0]}"]`);
  eq('touche 13 présente', await p.$$eval(`[data-a=f7][data-k="${k[0]}"][data-op=n][data-v="13"]`, e => e.length), 1);
  for (const v of [13, 12, 11, 10, 9, 7]) await p.click(`[data-a=f7][data-k="${k[0]}"][data-op=n][data-v="${v}"]`);
  await p.click(`[data-a=f7][data-k="${k[0]}"][data-op=half]`); await p.click(`[data-a=f7][data-k="${k[0]}"][data-op=m][data-v="4"]`);
  eq('Cathie : 62 ÷ 2 − 4', await p.inputValue(`#in-${k[0]}`), '27');
  await p.screenshot({path: T.out('f7v-calc.png')});
  await p.click(`.calc-t[data-k="${k[1]}"]`);
  for (const v of [13, 13, 1, 2, 3, 4, 5]) await p.click(`[data-a=f7][data-k="${k[1]}"][data-op=n][data-v="${v}"]`);
  eq('Roger : Lucky 13 + Flip 7 automatique', await p.inputValue(`#in-${k[1]}`), '56');
  eq('pas de doublon affiché', await p.$$eval(`#f7e-${k[1]} .neg`, e => e.length), 0);
  await p.click('[data-a=saveRound]');
  eq('totaux', await p.evaluate(() => Object.values(totals(curGame()))), [27, 56]);

  // Règles de la partie
  eq('règles Vengeance', await p.evaluate(() => /With a Vengeance/.test(rulesHtml('flip7', curGame())) && /Lucky 13/.test(rulesHtml('flip7', curGame()))), true);
  eq('règles classiques inchangées', await p.evaluate(() => /Seconde chance/.test(rulesHtml('flip7', null))), true);

  // Mode brutal
  await p.evaluate(() => tab('home')); await p.click('[data-a=setup][data-t=flip7]');
  eq('Vengeance retenue', await p.$eval('[data-a=setF7Ed].on', e => e.dataset.v), '1');
  for (const n of ['Cathie', 'Roger']) { await p.fill('#guestName', n); await p.click('[data-a=addGuest]'); }
  await p.check('#o-f7brutal'); await p.click('[data-a=start]');
  eq('brutal', await p.evaluate(() => curGame().opts.brutal), true);
  await p.click('[data-a=addRound]');
  const k2 = await p.$$eval('.calc-t', e => e.map(x => x.dataset.k));
  await p.click(`.calc-t[data-k="${k2[0]}"]`);
  for (const v of [3, 2]) await p.click(`[data-a=f7][data-k="${k2[0]}"][data-op=n][data-v="${v}"]`);
  await p.click(`[data-a=f7][data-k="${k2[0]}"][data-op=m][data-v="10"]`); await p.click(`[data-a=f7][data-k="${k2[0]}"][data-op=hit]`);
  eq('brutal : 5 − 10 − 15', await p.inputValue(`#in-${k2[0]}`), '-20');
  await p.screenshot({path: T.out('f7v-brutal.png')});
  await p.click('[data-a=saveRound]');
  eq('total négatif', await p.evaluate(() => totals(curGame())[curGame().players[0].key]), -20);

  // Flip 7 classique toujours pareil
  eq('classique', await p.evaluate(() => f7Pts({nums:[3,7,12], x2:true, mods:[4], bonus:false, bust:false}, {type:'flip7', opts:{}})), 48);
  await b.close();
  console.log('ERRORS', JSON.stringify(errs));
})();
