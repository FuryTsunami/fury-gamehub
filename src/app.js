const invoke = window.__TAURI__.core.invoke, $ = s => document.querySelector(s);
let library = [], view = 'library', timer, request = 0;
const art = id => `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`;

function render(games) {
  $('#grid').replaceChildren(...games.map(g => {
    const card = document.createElement('article');
    const img = document.createElement(g.img ? 'img' : 'div');
    if (g.img) img.src = g.img; else img.className = 'noart';
    const body = document.createElement('div'), name = document.createElement('b'),
      info = document.createElement('span'), btn = document.createElement('button');
    name.textContent = g.name; info.textContent = g.info; btn.textContent = g.action;
    btn.onclick = () => invoke('open_link', { url: g.url }).catch(e => $('#status').textContent = e);
    body.append(name, info, btn); card.append(img, body); return card;
  }));
}

async function loadLibrary() {
  $('#status').textContent = 'Loading your games…';
  const local = await invoke('installed');
  let owned = [], note = 'Add your Steam key in Settings to see your Steam games.';
  const key = localStorage.getItem('key'), id = localStorage.getItem('sid');
  if (key && id) try {
    owned = (await invoke('steam_owned', { key, id })).response.games || [];
    note = owned.length ? '' : 'Steam sent no games. Check your SteamID and privacy settings.';
  } catch (e) { note = `Could not load Steam: ${e}`; }
  library = owned.map(g => {
    const on = local.steam.includes(String(g.appid));
    return { name: g.name, img: art(g.appid), info: `Steam, ${Math.round(g.playtime_forever / 60)} h played`,
      action: on ? 'Play' : 'Install', url: `steam://${on ? 'rungameid' : 'install'}/${g.appid}` };
  }).concat(local.epic.map(g => ({ name: g.name, info: 'Epic, installed', action: 'Play', url: g.uri })))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (view === 'library') { $('#status').textContent = note || `${library.length} games`; filter(); }
}

function filter() {
  const q = $('#search').value.toLowerCase();
  render(library.filter(g => g.name.toLowerCase().includes(q)));
}

async function store() {
  const term = $('#search').value.trim(), mine = ++request;
  if (!term) { render([]); $('#status').textContent = 'Type a game name to search Steam.'; return; }
  try {
    const { items = [] } = await invoke('steam_search', { term });
    if (mine !== request || view !== 'store') return;
    $('#status').textContent = items.length ? '' : 'No games found.';
    render(items.map(i => ({ name: i.name, img: art(i.id),
      info: i.price ? `₹${(i.price.final / 100).toLocaleString('en-IN')}` : 'See price on Steam',
      action: 'View on Steam', url: `https://store.steampowered.com/app/${i.id}/` })));
  } catch (e) { $('#status').textContent = `Search failed: ${e}`; }
}

function show(next) {
  view = next; request++;
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === next));
  const set = next === 'settings';
  $('#settings').hidden = !set; $('#grid').hidden = $('#search').hidden = $('#status').hidden = set;
  $('#search').value = '';
  $('#search').placeholder = next === 'store' ? 'Search the Steam store' : 'Search your library';
  if (next === 'library') loadLibrary(); else if (next === 'store') store();
}

document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => show(b.dataset.view));
$('#search').oninput = () => { clearTimeout(timer); timer = setTimeout(view === 'store' ? store : filter, 300); };
$('#save').onclick = () => {
  localStorage.setItem('key', $('#key').value.trim()); localStorage.setItem('sid', $('#sid').value.trim());
  show('library');
};
$('#key').value = localStorage.getItem('key') || ''; $('#sid').value = localStorage.getItem('sid') || '';
loadLibrary();
