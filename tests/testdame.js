// Dame de pique : saisie des cœurs, dame, grand chelem, sens de la passe, mode équipes et valet de carreau
const T = require('./_env');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const eq = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? '✓ ' : '✗ ') + what + ' :', JSON.stringify(got)); if(!ok) errs.push(what + ' attendu ' + JSON.stringify(want)); };
  await p.goto(T.src);
  const setup = async (names, teams) => { await p.evaluate(() => tab('home')); await p.click('[data-a=setup][data-t=dame]'); await p.evaluate(() => { S.sel = []; S.guests = []; render(); });
    for (const n of names) { await p.fill('#guestName', n); await p.click('[data-a=addGuest]'); }
    if (teams) await p.click('[data-a=setTeams][data-v="1"]'); };
  const hearts = async (h) => { const seat = await p.evaluate(() => realPlayers(curGame()).map(x => x.key));
    for (let i = 0; i < seat.length; i++) for (let k = 0; k < h[i]; k++) await p.click(`[data-a=dmH][data-k="${seat[i]}"][data-d="1"]`);
    return seat; };
  const pick = async (name, seat, i) => p.click(`input[name=${name}][value="${seat[i]}"]`);

  // --- Individuel, 4 joueurs ---
  await setup(['Roger', 'Cathie', 'Marie', 'Paul']);
  eq('catégorie Jeux de cartes', await p.evaluate(() => CATS[0][1].includes('dame')), true);
  await p.click('[data-a=start]');
  eq('passe manche 1', (await p.textContent('.dealer small')).trim(), 'Manche 1 · passe de 3 cartes à gauche');
  await p.click('[data-a=addRound]');
  let seat = await hearts([5, 3, 2, 2]);
  await pick('dmq', seat, 1);
  await p.click('[data-a=saveRound]'); await p.waitForTimeout(100);
  eq('il manque un cœur : refusé', await p.evaluate(() => curGame().rounds.length), 0);
  await p.click(`[data-a=dmH][data-k="${seat[3]}"][data-d="1"]`);
  await p.screenshot({path: T.out('dame-saisie.png')});
  await p.click('[data-a=saveRound]');
  eq('manche 1', await p.evaluate(() => Object.values(totals(curGame()))), [5, 16, 2, 3]);
  eq('passe manche 2', (await p.textContent('.dealer small')).trim(), 'Manche 2 · passe de 3 cartes à droite');
  // Grand chelem de Marie : les autres + 26
  await p.click('[data-a=addRound]'); seat = await hearts([0, 0, 13, 0]); await pick('dmq', seat, 2);
  eq('aperçu grand chelem', (await p.textContent('#dmSum')).includes('Grand chelem pour Marie'), true);
  await p.click('[data-a=saveRound]');
  eq('après grand chelem', await p.evaluate(() => Object.values(totals(curGame()))), [31, 42, 2, 29]);
  eq('marques ♠ et 🌙', await p.evaluate(() => [...document.querySelectorAll('table.sheet tbody td button')].map(b => b.textContent.replace(/[\d\s]/g, ''))), ['', '♠', '', '', '', '', '🌙', '']);
  eq('passe manche 3 et 4', await p.evaluate(() => [dmPass(curGame(), 2), dmPass(curGame(), 3)]), ['en face', 'pas de passe']);
  eq('annonce vocale', await p.evaluate(() => annText(curGame())), 'Manche 3 : c’est à Marie de brasser. Passez trois cartes en face.');
  // Correction de la manche 1 : la dame passe à Roger
  await p.click('[data-a=editRound][data-i="0"]'); eq('cœurs repris', (await p.textContent('#dmSum')).includes('13 / 13'), true);
  seat = await p.evaluate(() => realPlayers(curGame()).map(x => x.key)); await pick('dmq', seat, 0); await p.click('[data-a=saveRound]');
  eq('après correction', await p.evaluate(() => Object.values(totals(curGame()))), [44, 29, 2, 29]);
  await p.screenshot({path: T.out('dame-feuille.png'), fullPage: true});
  eq('règles', (await p.evaluate(() => rulesHtml('dame', curGame()))).includes('3 à 6 joueurs'), true);
  eq('Ludo reconnaît le jeu', await p.evaluate(() => HELP_GAMES.find(([k, re]) => re.test(hNorm('comment compter les cœurs'))) [0]), 'dame');
  eq('note d’analyse', await p.evaluate(() => anRoundNote(curGame(), curGame().rounds[1], curGame().players[2].key)), '13 cœurs + dame de pique, grand chelem');

  // --- En équipes, 4 joueurs (A : Roger et Marie, B : Cathie et Paul), valet de carreau, tireur −26 ---
  await setup(['Roger', 'Cathie', 'Marie', 'Paul'], true);
  await p.click('[data-a=setMoon][data-v=minus]'); await p.check('#o-dmjack');
  await p.click('[data-a=start]');
  eq('équipes', await p.evaluate(() => curGame().players.map(x => x.name)), ['Roger et Marie', 'Cathie et Paul']);
  eq('brasseur par joueur', await p.textContent('.dealer b'), 'Roger');
  await p.click('[data-a=addRound]'); seat = await hearts([4, 2, 3, 4]); await pick('dmq', seat, 3); await pick('dmj', seat, 0);
  await p.screenshot({path: T.out('dame-equipes.png')});
  await p.click('[data-a=saveRound]');
  eq('équipes manche 1', await p.evaluate(() => Object.values(totals(curGame()))), [-3, 19]);
  eq('brasseur suivant', await p.textContent('.dealer b'), 'Cathie');
  // Grand chelem partagé par l'équipe A (Roger 7 cœurs, Marie 6 cœurs + dame) : −26 pour A ; valet chez Paul
  await p.click('[data-a=addRound]'); seat = await hearts([7, 0, 6, 0]); await pick('dmq', seat, 2); await pick('dmj', seat, 3);
  await p.click('[data-a=saveRound]');
  eq('grand chelem d’équipe', await p.evaluate(() => Object.values(totals(curGame()))), [-29, 9]);
  eq('faits Ludo', (await p.evaluate(() => anFacts(curGame()).join(' | '))).includes('Marie (équipe A) : a pris la dame de pique 1 fois'), true);
  console.log('erreurs', JSON.stringify(errs)); await b.close();
})();
