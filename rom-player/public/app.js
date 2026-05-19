let games = [];
let systems = [];
let activeFilter = null;

const systemShort = {
  'NES': 'NES', 'SNES': 'SNES', 'N64': 'N64', 'GBA': 'GBA',
  'Game Boy': 'GB', 'GBC': 'GBC', 'Genesis': 'MD', 'Master System': 'SMS',
  'Game Gear': 'GG', 'TurboGrafx-16': 'PCE', 'Lynx': 'Lynx',
  'Atari 2600': 'A26', 'Atari 7800': 'A78', 'PlayStation': 'PS1', 'NDS': 'NDS'
};

async function loadGames() {
  const res = await fetch('/api/roms');
  const data = await res.json();
  games = data.games || [];
  systems = data.systems || [];
  render();
}

function render() {
  const filtered = activeFilter
    ? games.filter(g => g.system === activeFilter)
    : games;

  const grid = document.getElementById('grid');
  const empty = document.getElementById('empty-state');

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
  } else {
    empty.style.display = 'none';
    grid.innerHTML = filtered.map(g => {
      const hasArt = g.boxart && g.boxart !== '';
      return `
      <div class="game-card" data-filename="${g.filename.replace(/"/g, '&quot;')}">
        <div class="art">
          ${hasArt ? `<img src="${g.boxart}" alt="${g.name}" loading="lazy">`
                   : `<span class="placeholder">🎮</span>`}
        </div>
        <div class="info">
          <div class="game-title">${g.name}</div>
          <div class="game-meta">${g.system}</div>
        </div>
      </div>`;
    }).join('');

    grid.querySelectorAll('.game-card').forEach(el => {
      el.addEventListener('click', () => {
        const filename = el.dataset.filename;
        const game = games.find(g => g.filename === filename);
        if (game) playGame(game);
      });
    });
  }

  renderNav();
}

function renderNav() {
  const nav = document.getElementById('console-nav');
  nav.innerHTML = `
    <button class="console-chip${!activeFilter ? ' active' : ''}" data-filter="">All</button>
    ${systems.map(s => `
      <button class="console-chip${activeFilter === s ? ' active' : ''}" data-filter="${s}">${systemShort[s] || s}</button>
    `).join('')}
  `;
  nav.querySelectorAll('.console-chip').forEach(el => {
    el.addEventListener('click', () => {
      activeFilter = el.dataset.filter || null;
      render();
    });
  });
}

function playGame(game) {
  window.location.href = '/play.html?rom=' + encodeURIComponent(game.filename);
}

document.getElementById('rom-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const form = new FormData();
  form.append('rom', file);
  const res = await fetch('/api/upload', { method: 'POST', body: form });
  if (!res.ok) { toast('Upload failed - invalid file type'); e.target.value = ''; return; }
  e.target.value = '';
  toast('Uploading ' + file.name + '...');
  await loadGames();
  toast('Uploaded ' + file.name);
});

document.getElementById('search').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  document.querySelectorAll('.game-card').forEach(el => {
    const name = el.querySelector('.game-title').textContent.toLowerCase();
    el.style.display = name.includes(q) ? '' : 'none';
  });
});

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._hide);
  el._hide = setTimeout(() => el.classList.remove('show'), 3000);
}

loadGames();
