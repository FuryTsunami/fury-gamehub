const invoke = window.__TAURI__.core.invoke, $ = s => document.querySelector(s), all = s => document.querySelectorAll(s);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let library = [], view = 'library', start = 0, ticket = 0, timer, favs = read('favs', []);
const say = t => $('#status').textContent = t;
const open_ = url => invoke('open_link', { url }).catch(say);

function card(g) {
  const el = (t, text) => { const e = document.createElement(t); if (text) e.textContent = text; return e; };
  const c = el('article'), img = el(g.img ? 'img' : 'div'), body = el('div'), go = el('button', g.action);
  if (g.img) { img.src = g.img; img.loading = 'lazy'; } else img.className = 'noart';
  go.className = 'main'; go.onclick = () => open_(g.url);
  const info = el('span', g.info); body.append(el('b', g.name), info, go);
  if (g.fid) {
    const f = el('button', favs.includes(g.fid) ? '★ Favourite' : '☆ Add favourite');
    f.onclick = () => { favs = favs.includes(g.fid) ? favs.filter(x => x !== g.fid) : [...favs, g.fid]; write('favs', favs); filter(); };
    body.append(f);
  }
  c.append(img, body); c.info = info; return c;
}

function shown() {
  const q = $('#search').value.toLowerCase(), f = $('#filter').value;
  return library.filter(g => g.name.toLowerCase().includes(q) && (f === 'all' || f === g.from || (f === 'on' && g.on) || (f === 'fav' && favs.includes(g.fid))))
    .sort((a, b) => ($('#sort').value === 'hours' && b.hours - a.hours) || a.name.localeCompare(b.name));
}
function filter() { const list = shown(); $('#grid').replaceChildren(...list.map(card)); say(`${list.length} games`); }

async function loadLibrary() {
  say('Loading your games…');
  let local = { steam: [], epic: [] }, owned = [], note = '';
  try {
    local = await invoke('installed');
    const key = read('key'), id = read('sid');
    if (key && id) owned = (await invoke('steam_owned', { key, id })).response.games || [];
  } catch (e) { note = `Could not load: ${e}`; }
  const steam = owned.map(g => {
    const on = local.steam.includes(String(g.appid));
    return { from: 'Steam', fid: `s${g.appid}`, name: g.name, on, hours: g.playtime_forever / 60,
      img: `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg`,
      info: `Steam, ${Math.round(g.playtime_forever / 60)} h played`, action: on ? 'Play' : 'Install', url: `steam://${on ? 'rungameid' : 'install'}/${g.appid}` };
  });
  const have = new Map(local.epic.map(g => [g.app, g])), cloud = read('epic', []);
  const epic = [...cloud, ...local.epic.filter(g => !cloud.some(c => c.app === g.app))].map(g => {
    const on = have.has(g.app);
    return { from: 'Epic', fid: `e${g.app}`, name: g.name || g.app, on, hours: 0, img: g.img, info: on ? 'Epic, installed' : 'Epic, owned',
      action: on ? 'Play' : 'Install in Epic', url: on ? have.get(g.app).uri : `com.epicgames.launcher://apps/${g.id}?action=install` };
  });
  library = [...steam, ...epic];
  if (view !== 'library') return;
  filter();
  if (note) say(note); else if (!library.length) say('No games yet. Connect Steam or Epic in Settings.');
}

async function store(reset) {
  if (reset) { start = 0; $('#grid').replaceChildren(); }
  const mine = ++ticket; say('Loading Steam store…'); $('#more').hidden = true;
  try {
    const { items = [] } = await invoke('store_page', { term: $('#search').value.trim(), start });
    if (mine !== ticket || view !== 'store') return;
    const cards = new Map();
    for (const i of items) {
      const id = i.logo.match(/\/apps\/(\d+)/)?.[1];
      if (id) cards.set(id, card({ name: i.name, img: `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`, info: 'See price on Steam', action: 'View on Steam', url: `https://store.steampowered.com/app/${id}/` }));
    }
    $('#grid').append(...cards.values()); start += 48; say(items.length ? '' : 'No more games.'); $('#more').hidden = items.length < 48;
    if (cards.size) {
      const p = await invoke('prices', { ids: [...cards.keys()].join(',') });
      for (const [id, c] of cards) { const o = p[id]?.data?.price_overview; if (o) c.info.textContent = o.final_formatted; }
    }
  } catch (e) { if (mine === ticket) say(`Store: ${e}`); }
}

function show(next) {
  view = next; ticket++;
  all('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === next));
  $('#settings').hidden = next !== 'settings';
  $('#bar').hidden = $('#grid').hidden = $('#status').hidden = next === 'settings'; $('#more').hidden = true;
  $('#filter').hidden = $('#sort').hidden = $('#random').hidden = next !== 'library';
  $('#search').value = ''; $('#search').placeholder = next === 'store' ? 'Search all Steam games' : 'Search your library';
  if (next === 'library') loadLibrary(); else if (next === 'store') store(true);
}

async function steamLogin() {
  show('settings'); $('#slogin').textContent = 'Finish login in your browser…';
  try {
    const id = await invoke('steam_login'); write('sid', id); $('#sid').value = id;
    $('#slogin').textContent = 'Logged in with Steam';
    if (read('key')) show('library'); else alertText('Now add your API key, then save.');
  } catch (e) { $('#slogin').textContent = 'Log in with Steam'; alertText(e); }
}
const alertText = t => $('#slogin').textContent = String(t);

async function epicLogin() {
  let code = $('#code').value.trim(); try { code = JSON.parse(code).authorizationCode; } catch {}
  if (!code) return;
  const b = $('#elogin'); b.disabled = true; b.textContent = 'Loading, this can take a few minutes…';
  try { write('epic', await invoke('epic_library', { code })); $('#code').value = ''; b.textContent = '3. Load my Epic games'; show('library'); }
  catch (e) { b.textContent = String(e); }
  b.disabled = false;
}

const db = new Promise((ok, no) => { const r = indexedDB.open('gamehub', 1); r.onupgradeneeded = () => r.result.createObjectStore('bg'); r.onsuccess = () => ok(r.result); r.onerror = no; });
const tx = async (mode, fn) => { const d = await db; return new Promise((ok, no) => { const r = fn(d.transaction('bg', mode).objectStore('bg')); r.onsuccess = () => ok(r.result); r.onerror = no; }); };
function paint(file) {
  const old = $('#bg').firstChild; if (old) URL.revokeObjectURL(old.src);
  $('#bg').replaceChildren(); if (!file) return;
  const m = document.createElement(file.type.startsWith('video') ? 'video' : 'img');
  m.muted = m.autoplay = m.loop = true; m.src = URL.createObjectURL(file); $('#bg').append(m);
}
function style() {
  const s = document.documentElement.style;
  s.setProperty('--o', $('#alpha').value / 100); s.setProperty('--w', $('#size').value + 'px'); s.setProperty('--a', $('#accent').value);
  write('look', [$('#alpha').value, $('#size').value, $('#accent').value]);
}

[$('#alpha').value, $('#size').value, $('#accent').value] = read('look', [30, 230, '#a855f7']); style();
['#alpha', '#size', '#accent'].forEach(i => $(i).oninput = style);
$('#file').onchange = async e => { const f = e.target.files[0]; if (f) { paint(f); await tx('readwrite', s => s.put(f, 'f')); } };
$('#clear').onclick = async () => { paint(); $('#file').value = ''; await tx('readwrite', s => s.delete('f')); };
tx('readonly', s => s.get('f')).then(paint);
all('[data-view]').forEach(b => b.onclick = () => show(b.dataset.view));
all('[data-link]').forEach(b => b.onclick = () => open_(b.dataset.link));
all('[data-go]').forEach(b => b.onclick = () => { $('#welcome').hidden = true; write('seen', 1); const g = b.dataset.go; if (g === 'steam') steamLogin(); else show(g === 'epic' ? 'settings' : 'store'); });
$('#search').oninput = () => { clearTimeout(timer); timer = setTimeout(() => view === 'store' ? store(true) : filter(), 400); };
$('#filter').onchange = $('#sort').onchange = filter;
$('#more').onclick = () => store();
$('#random').onclick = () => { const l = shown(); if (l.length) { const g = l[Math.floor(Math.random() * l.length)]; $('#grid').replaceChildren(card(g)); say('Your pick. Choose Library to see everything.'); } };
$('#slogin').onclick = steamLogin; $('#elogin').onclick = epicLogin;
$('#save').onclick = () => { write('key', $('#key').value.trim()); write('sid', $('#sid').value.trim()); show('library'); };
$('#out').onclick = () => { ['key', 'sid', 'epic', 'favs', 'seen'].forEach(k => localStorage.removeItem(k)); location.reload(); };
$('#key').value = read('key', ''); $('#sid').value = read('sid', '');
show('library'); $('#welcome').hidden = !!read('seen');
