const io_ = io(), app = document.getElementById('app');
let me = null, view = 'menu', room = null, G = null, sel = null, ends = 0, audio;
const pref = JSON.parse(localStorage.getItem('cc_pref') || '{"sound":true,"anim":true}');
const SHOP = { lava: ['Láva hátlap', 150], ocean: ['Óceán hátlap', 150], gold: ['Arany hátlap', 400], neon: ['Neon dizájn', 200], glass: ['Üveg dizájn', 300] };

const toast = t => { const e = document.getElementById('toast'); e.textContent = t; clearTimeout(e.t); e.t = setTimeout(() => e.textContent = '', 2500); };
const send = (ev, data, done) => io_.emit(ev, data || {}, r => {
  if (r.err) return toast(r.err);
  if (r.profile) { me = r.profile; render(); }
  done?.(r);
});
function beep() {
  if (!pref.sound) return;
  audio ||= new AudioContext();
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = 520; g.gain.setValueAtTime(.08, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .15);
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + .15);
}

io_.on('connect', () => io_.emit('hello', { token: localStorage.getItem('cc_token') }, r => {
  localStorage.setItem('cc_token', r.token); me = r.profile;
  if (!r.inRoom) { room = G = null; view = 'menu'; }
  render();
}));
io_.on('disconnect', () => toast('Megszakadt a kapcsolat, újracsatlakozás…'));
io_.on('profile', p => { me = p; render(); });
io_.on('room', r => { room = r; G = null; view = 'room'; render(); });
io_.on('state', s => {
  const fresh = JSON.stringify(s.last) !== JSON.stringify(G?.last);
  const rect = fresh && s.last && document.querySelector(`[data-k="${s.last.from}"]`)?.getBoundingClientRect();
  if (s.turn !== G?.turn) sel = null;
  G = s; view = 'game'; ends = Date.now() + s.left; render();
  if (!fresh || !s.last) return;
  beep();
  const el = document.querySelector(`[data-k="${s.last.to}"]`);
  if (pref.anim && rect && el) {
    const to = el.getBoundingClientRect();
    el.animate([{ transform: `translate(${rect.x - to.x}px,${rect.y - to.y}px) rotate(-12deg)` }, { transform: 'none' }], { duration: 450, easing: 'ease-out' });
  }
});

const btn = (label, act, arg = '') => `<button data-act="${act}" data-arg="${arg}">${label}</button>`;
const card = (c, attrs = '', count) => `<button class="card ${c === undefined ? 'empty' : c === 0 ? 'joker' : 'c' + Math.floor((c - 1) / 3)}" ${attrs}>${c === undefined ? '–' : c === 0 ? '★' : c}${count ? `<small>${count}</small>` : ''}</button>`;
const back = (b, attrs = '') => `<button class="card back ${b}" ${attrs} aria-label="hátlap"></button>`;
const page = (title, body) => `<h2>${title}</h2>${body}<div class="row">${btn('Vissza a főmenübe', 'go', 'menu')}</div>`;

const screens = {
  menu: () => `<h1>COLOR<br>CLASH</h1><p>${me.name} · ${me.level}. szint · ${me.coins} érme</p><div class="menu">
    ${btn('JÁTÉK', 'go', 'play')}${btn('GYORS JÁTÉK', 'quick')}${btn('SZOBA LÉTREHOZÁSA', 'create')}${btn('CSATLAKOZÁS', 'go', 'join')}
    ${btn('JÁTÉK BOTOK ELLEN', 'go', 'bots')}${btn('BOLT', 'go', 'shop')}${btn('KÁRTYAGYŰJTEMÉNY', 'go', 'collection')}
    ${btn('PROFIL ÉS STATISZTIKA', 'go', 'stats')}${btn('RANGLISTA', 'top')}${btn('NAPI JUTALOM', 'daily')}${btn('BEÁLLÍTÁSOK', 'go', 'settings')}</div>`,
  play: () => page('Játékmód', `<div class="menu">${btn('Gyors játék', 'quick')}${btn('Privát szoba', 'create')}${btn('Csatlakozás kóddal', 'go', 'join')}${btn('Botok ellen', 'go', 'bots')}</div><p>Ürítsd ki elsőként a készletpaklidat! A közös paklik 1-től 12-ig épülnek, a ★ Joker bármi lehet. Válassz egy lapot, majd egy célpaklit. A kör végén tegyél egy kézben lévő lapot a saját dobópaklidra.</p>`),
  join: () => page('Csatlakozás', `<input id="code" maxlength="6" placeholder="Szobakód"> ${btn('Belépés', 'join')}`),
  bots: () => page('Botok ellen', `<div class="menu">${[1, 2, 3].map(n => btn(n + ' bot ellen', 'bots', n)).join('')}</div>`),
  room: () => `<h2>${room.pub ? 'Ellenfelek keresése…' : 'Szobakód: ' + room.code}</h2>${room.names.map(n => `<p>${n}</p>`).join('')}
    <p>${room.pub ? 'Egyedül 15 mp után bot csatlakozik; több játékossal 5 mp múlva indul.' : ''}</p>
    <div class="row">${room.host && !room.pub ? btn('Indítás', 'start') + btn('Bot hozzáadása', 'addbot') : ''}${btn('Kilépés', 'leave')}</div>`,
  shop: () => page(`Bolt · ${me.coins} érme`, Object.entries(SHOP).map(([k, [n, price]]) => `<div class="row">${n.includes('hátlap') ? back(k) : `<span class="${k}">${card(7)}</span>`}<b>${n}</b>${me.owned.includes(k) ? 'Megvan' : btn(price + ' érme', 'buy', k)}</div>`).join('')),
  collection: () => page('Kártyagyűjtemény', `<div class="row">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0].map(c => card(c)).join('')}</div><h2>Hátlapok és dizájnok</h2>
    ${me.owned.map(k => `<div class="row">${k === 'classic' || k === 'neon' || k === 'glass' ? `<span class="${k}">${card(5)}</span>` : back(k)}${me.back === k || me.design === k ? 'Használatban' : btn('Használom', 'equip', k)}</div>`).join('')}`),
  stats: () => page('Profil', `<input id="name" maxlength="16" value="${me.name}"> ${btn('Név mentése', 'name')}<p>${me.level}. szint, ${me.xp % 300}/300 XP</p><progress max="300" value="${me.xp % 300}"></progress>
    <p>Győzelem: ${me.wins} · Vereség: ${me.losses} · Nyerési arány: ${Math.round(100 * me.wins / (me.wins + me.losses || 1))}%</p>`),
  top: () => page('Ranglista', `<table><tr><th>#<th>Név<th>Győzelem<th>Szint</tr>${screens.list.map((u, i) => `<tr><td>${i + 1}<td>${u.name}<td>${u.wins}<td>${u.level}</tr>`).join('')}</table>`),
  settings: () => page('Beállítások', `<div class="menu">${btn('Hang: ' + (pref.sound ? 'be' : 'ki'), 'pref', 'sound')}${btn('Animációk: ' + (pref.anim ? 'be' : 'ki'), 'pref', 'anim')}</div>`),
  game() {
    const s = G, p = s.players[s.me], mine = s.turn === s.me;
    const on = (src, i) => sel?.src === src && sel.i === i ? 'sel' : '';
    const pick = (html, src, i) => on(src, i) ? html.replace('class="card', 'class="card sel') : html;
    const opps = s.players.map((o, i) => i === s.me ? '' : `<div class="opp ${s.turn === i ? 'active' : ''}"><b>${o.name}</b>${o.off ? ' (offline)' : ''}
      <div class="row">${card(o.top, `data-k="s${i}"`, o.stock)}${o.disc.map((d, j) => card(d.top, `data-k="d${i}-${j}"`, d.n)).join('')}</div><span data-k="h${i}">Kézben: ${o.hand}</span></div>`).join('');
    const end = s.winner === null ? '' : `<div class="overlay"><h1>${s.winner === s.me ? 'Győzelem!' : 'Vereség'}</h1><p>${s.players[s.winner].name} ürítette ki elsőként a készletét.</p>
      <p>${s.reward ? `+${s.reward.coins} érme, +${s.reward.xp} XP` : ''}</p>${btn('Visszavágó', 'start')}${btn('Főmenü', 'leave')}</div>`;
    return `${opps}<div class="row">${back('aurora', 'disabled')}<span>Húzó<br>${s.draw}</span>
      ${s.builds.map((b, i) => card(b.n ? b.top : undefined, `data-act="build" data-arg="${i}" data-k="b${i}"`, b.n ? (b.top ? '' : '=' + b.n) : '1')).join('')}</div>
      <div id="turn">${mine ? 'Te jössz' : s.players[s.turn].name + ' lép'} <span id="time"></span></div>
      <div class="row"><span>Készlet<br>${pick(card(p.top, `data-act="src" data-arg="stock" data-k="s${s.me}"`, p.stock), 'stock')}</span>
      <span>Dobópaklik<br>${p.disc.map((d, j) => pick(card(d.top, `data-act="disc" data-arg="${j}" data-k="d${s.me}-${j}"`, d.n), 'disc', j)).join(' ')}</span></div>
      <div class="row" data-k="h${s.me}">${s.hand.map((c, i) => pick(card(c, `data-act="hand" data-arg="${i}"`), 'hand', i)).join('')}</div>
      ${btn('Kilépés a meccsből', 'leave')}${end}`;
  }
};
function render() {
  if (!me) return;
  if (view === 'game') document.body.className = me.design; else document.body.className = view === 'shop' || view === 'collection' ? '' : me.design;
  app.innerHTML = screens[view]();
}
const select = (src, i) => { sel = sel?.src === src && sel.i === i ? null : { src, i }; render(); };
const actions = {
  go: v => { view = v; render(); },
  quick: () => send('quick'), create: () => send('create'), start: () => send('start'), addbot: () => send('addbot'),
  join: () => send('join', { code: document.getElementById('code').value }),
  bots: n => send('bots', { n: +n }),
  leave: () => send('leave', {}, () => { room = G = sel = null; view = 'menu'; render(); }),
  buy: item => send('buy', { item }), equip: item => send('equip', { item }),
  name: () => send('name', { name: document.getElementById('name').value }),
  daily: () => send('daily', {}, () => toast('+100 érme')),
  top: () => send('top', {}, r => { screens.list = r.list; view = 'top'; render(); }),
  pref: k => { pref[k] = !pref[k]; localStorage.setItem('cc_pref', JSON.stringify(pref)); render(); },
  src: () => select('stock'),
  hand: i => select('hand', +i),
  disc: j => {
    if (sel?.src === 'hand') { send('discard', { i: sel.i, to: +j }); sel = null; }
    else select('disc', +j);
  },
  build: to => {
    if (!sel) return toast('Előbb válassz egy lapot.');
    send('move', { ...sel, to: +to }); sel = null; render();
  }
};
app.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act](b.dataset.arg); });
setInterval(() => { const t = document.getElementById('time'); if (t && G) t.textContent = `(${Math.max(0, Math.ceil((ends - Date.now()) / 1000))} mp)`; }, 500);
