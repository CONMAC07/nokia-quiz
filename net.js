/* =========================================================
   Canlı bağlantı katmanı — sunucu ekranı ve telefonlar aynı arayüzü kullanır.
   İki arka uç:
   · firebase : Firebase Realtime Database + anonim oturum (gerçek ders)
   · local    : localStorage + BroadcastChannel (aynı tarayıcıda deneme)
   Veri yapısı (games/<PIN>/…):
     host               sunucunun kimliği (uid)
     state              {phase, i, qk, n, start, dur, total}
     players/<uid>      {name, at}
     answers/<qk>/<uid> {a, t}
     left/<qk>/<uid>    {s, t}   soru açıkken sayfadan ayrıldı (s: saniye)
     scores/<uid>       {total, rank, ok, pts, a}
   ========================================================= */
'use strict';
const NET = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  let mode = 'local', uid = null, offset = 0, fb = null, db = null;

  /* ---------- yerel arka uç ---------- */
  const LS = 'nq:';
  const chan = ('BroadcastChannel' in window) ? new BroadcastChannel('nokia-quiz') : null;
  const subs = new Set();
  function lget(path) {
    const pre = LS + path, out = {};
    let leaf;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k === pre) leaf = JSON.parse(localStorage.getItem(k));
      else if (k.startsWith(pre + '/')) {
        const parts = k.slice(pre.length + 1).split('/');
        let o = out; parts.slice(0, -1).forEach(p => { o = o[p] = o[p] || {}; });
        o[parts[parts.length - 1]] = JSON.parse(localStorage.getItem(k));
      }
    }
    return leaf !== undefined ? leaf : (Object.keys(out).length ? out : null);
  }
  function lclear(path) {
    const pre = LS + path;
    Object.keys(localStorage).filter(k => k === pre || k.startsWith(pre + '/')).forEach(k => localStorage.removeItem(k));
  }
  function lset(path, val) {
    lclear(path);
    if (val !== null && val !== undefined) {
      const walk = (p, v) => {
        if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(p + '/' + k, x));
        else localStorage.setItem(LS + p, JSON.stringify(v));
      };
      walk(path, val);
    }
    notify(path);
  }
  function notify(path) { fire(path); if (chan) chan.postMessage(path); }
  function fire(path) { subs.forEach(s => { if (path.startsWith(s.path) || s.path.startsWith(path)) s.cb(lget(s.path)); }); }
  if (chan) chan.onmessage = e => fire(e.data);
  window.addEventListener('storage', e => { if (e.key && e.key.startsWith(LS)) fire(e.key.slice(LS.length)); });
  function lwatch(path, cb) { const s = { path, cb }; subs.add(s); cb(lget(path)); return () => subs.delete(s); }

  /* ---------- ortak arayüz ---------- */
  async function init() {
    const cfg = window.QUIZ_FIREBASE;
    if (cfg && cfg.apiKey) {
      const [app, auth, rtdb] = await Promise.all([
        import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
      const a = app.initializeApp(cfg);
      /* ?nqtest: test için her pencereye geçici kimlik (aynı tarayıcıda çok oyuncu) */
      const au = /[?&]nqtest/.test(location.search) ? auth.initializeAuth(a, { persistence: auth.inMemoryPersistence }) : auth.getAuth(a);
      const cred = await auth.signInAnonymously(au);
      uid = cred.user.uid;
      db = rtdb.getDatabase(a); fb = rtdb;
      fb.onValue(fb.ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
      mode = 'firebase';
    } else {
      /* her pencere/çerçeve ayrı bir katılımcı; yenilemede aynı kimlik korunur */
      const m = /^nq-uid:(\w+)$/.exec(window.name || '');
      uid = m ? m[1] : 'u' + Math.random().toString(36).slice(2, 10);
      window.name = 'nq-uid:' + uid;
      mode = 'local';
    }
    return { mode, uid };
  }
  const now = () => Date.now() + offset;
  const g = (pin, p = '') => 'games/' + pin + (p ? '/' + p : '');

  function get(path) { return mode === 'firebase' ? fb.get(fb.ref(db, path)).then(s => s.val()) : Promise.resolve(lget(path)); }
  function set(path, v) { return mode === 'firebase' ? fb.set(fb.ref(db, path), v) : Promise.resolve(lset(path, v)); }
  function watch(path, cb) {
    if (mode === 'firebase') return fb.onValue(fb.ref(db, path), s => cb(s.val()));
    return lwatch(path, cb);
  }

  /* ---------- sunucu ---------- */
  async function hostCreate() {
    for (let k = 0; k < 12; k++) {
      const pin = String(1000 + Math.floor(Math.random() * 9000));
      const cur = await get(g(pin, 'host'));
      if (cur) continue;
      try { await set(g(pin, 'host'), uid); return pin; } catch (e) { /* başkasına ait */ }
    }
    throw new Error('Boş PIN bulunamadı');
  }
  const setState = (pin, st) => set(g(pin, 'state'), st);
  const setScores = (pin, sc) => set(g(pin, 'scores'), sc);
  const kick = (pin, id) => set(g(pin, 'players/' + id), null);
  const onPlayers = (pin, cb) => watch(g(pin, 'players'), v => cb(v || {}));
  const onAnswers = (pin, qk, cb) => watch(g(pin, 'answers/' + qk), v => cb(v || {}));
  const onLeft = (pin, cb) => watch(g(pin, 'left'), v => cb(v || {}));
  const removeGame = pin => set(g(pin), null);

  /* ---------- telefon ---------- */
  const gameExists = async pin => !!(await get(g(pin, 'host')));
  const join = (pin, name) => set(g(pin, 'players/' + uid), { name, at: now() });
  const me = pin => get(g(pin, 'players/' + uid));
  const onMe = (pin, cb) => watch(g(pin, 'players/' + uid), cb);
  const onState = (pin, cb) => watch(g(pin, 'state'), cb);
  const onMyScore = (pin, cb) => watch(g(pin, 'scores/' + uid), cb);
  function answer(pin, qk, a) {
    const t = mode === 'firebase' ? fb.serverTimestamp() : now();
    return set(g(pin, 'answers/' + qk + '/' + uid), { a, t });
  }
  const markLeft = (pin, qk, s) => set(g(pin, 'left/' + qk + '/' + uid), { s, t: mode === 'firebase' ? fb.serverTimestamp() : now() });

  return { init, now, get mode() { return mode; }, get uid() { return uid; },
    hostCreate, setState, setScores, kick, onPlayers, onAnswers, onLeft, removeGame,
    gameExists, join, me, onMe, onState, onMyScore, answer, markLeft };
})();
