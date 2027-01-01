// Relais : plafond quotidien de la voix Google (lectures, caractères, appareil), jour de Toronto, refus sans appel à Google
const T = require('./_env');
const fs = require('fs'), path = require('path');
const { DatabaseSync } = require('node:sqlite');
(async () => {
  const errs = [];
  const eq = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? '✓ ' : '✗ ') + what + ' :', JSON.stringify(got)); if(!ok) errs.push(what + ' attendu ' + JSON.stringify(want)); };
  // Base D1 simulée (même interface que Cloudflare : prepare().bind().first()/run()/all(), batch)
  const mkDB = () => { const d = new DatabaseSync(':memory:');
    const st = (sql, args = []) => ({ bind: (...a) => st(sql, a), first: async () => d.prepare(sql).get(...args) || null,
      run: async () => (d.prepare(sql).run(...args), { success: true }), all: async () => ({ results: d.prepare(sql).all(...args) }) });
    return { prepare: sql => st(sql), batch: async l => Promise.all(l.map(x => x.run())), _d: d }; };
  // Horloge réglable (pour minuit à Toronto)
  let NOW = Date.parse('2027-01-01T20:00:00Z'); const RealDate = Date;
  global.Date = class extends RealDate { constructor(...a){ super(...(a.length ? a : [NOW])); } static now(){ return NOW; } };
  let google = 0;
  global.fetch = async (u, o) => { google++; return new Response(JSON.stringify({ audioContent: Buffer.from('MP3').toString('base64') }), { status: 200 }); };
  const src = path.join(T.out('..'), 'worker-test.mjs'); fs.writeFileSync(src, fs.readFileSync(path.join(__dirname, '..', 'server', 'worker.js')));
  const W = (await import(src + '?v=' + RealDate.now())).default;
  const env = { APP_TOKEN: 't', ANTHROPIC_API_KEY: 'x', GOOGLE_TTS_KEY: 'g', DB: mkDB(), TTS_DAILY_MAX: '5', TTS_CHARS_MAX: '100', TTS_DEVICE_MAX: '3' };
  const tts = (text, ip = '1.1.1.1', e = env) => W.fetch(new Request('https://r/tts', { method: 'POST', headers: { 'X-App-Token': 't', 'CF-Connecting-IP': ip, 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }), e);
  const codes = async (list) => { const out = []; for (const [t, ip] of list) out.push((await tts(t, ip)).status); return out; };
  eq('appareil : 3 permises puis refus', await codes([['Bonjour', 'a'], ['Bonjour', 'a'], ['Bonjour', 'a'], ['Bonjour', 'a']]), [200, 200, 200, 429]);
  eq('Google appelé 3 fois seulement', google, 3);
  const r = await tts('Bonjour', 'a'); const j = await r.json();
  eq('réponse du refus', [r.status, j.fallback, j.limit], [429, true, true]);
  eq('total du jour : 5 lectures puis refus', await codes([['Salut', 'b'], ['Salut', 'b'], ['Salut', 'c']]), [200, 200, 429]);
  NOW = Date.parse('2027-01-02T04:59:00Z');   // 23 h 59 à Toronto : toujours le même jour
  eq('23 h 59 à Toronto : encore refusé', (await tts('Salut', 'd')).status, 429);
  NOW = Date.parse('2027-01-02T05:01:00Z');   // 0 h 01 à Toronto : nouveau jour
  google = 0;
  eq('minuit à Toronto : remis à zéro', (await tts('Salut', 'a')).status, 200);
  eq('caractères : 60 + 60 > 100 refusé', await codes([['x'.repeat(60), 'e'], ['x'.repeat(60), 'f']]), [200, 429]);
  eq('texte trop long seul : refusé', (await tts('y'.repeat(150), 'g')).status, 429);
  eq('compteur du jour', env.DB._d.prepare("SELECT n, c FROM ttsday WHERE day = '2027-01-02'").get(), { n: 2, c: 65 });
  eq('aucune adresse IP gardée', env.DB._d.prepare('SELECT count(*) k FROM ttsdev WHERE h LIKE ?').get('%.%').k, 0);
  eq('ménage des jours passés', env.DB._d.prepare("SELECT count(*) k FROM ttsdev WHERE day < '2027-01-02'").get().k, 0);
  // Base en panne ou absente : refus (le coût reste borné), Google jamais appelé
  google = 0;
  const broken = { ...env, DB: { prepare: () => { throw new Error('D1 en panne'); }, batch: async () => { throw new Error('D1 en panne'); } } };
  eq('base en panne : refus', (await tts('Salut', 'h', broken)).status, 429);
  eq('sans base : refus', (await tts('Salut', 'h', { ...env, DB: undefined })).status, 429);
  eq('Google jamais appelé', google, 0);
  // Valeurs par défaut (200 lectures, 30 000 caractères, 100 par appareil)
  const env2 = { APP_TOKEN: 't', ANTHROPIC_API_KEY: 'x', GOOGLE_TTS_KEY: 'g', DB: mkDB() }; let n = 0;
  for (let i = 0; i < 120; i++) if ((await tts('Manche 3 : c’est à Marie de brasser.', 'ip' + (i % 2), env2)).status === 200) n++;
  eq('par défaut : 100 par appareil (2 appareils, 120 essais)', n, 120);
  for (let i = 0; i < 100; i++) await tts('Manche 3 : c’est à Marie de brasser.', 'z' + i, env2);
  eq('par défaut : 200 lectures au total', env2.DB._d.prepare('SELECT n FROM ttsday').get().n, 200);
  console.log('erreurs', JSON.stringify(errs));
})();
