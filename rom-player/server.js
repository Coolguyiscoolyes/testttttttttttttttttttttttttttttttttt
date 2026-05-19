const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

const ROMS_DIR = path.join(__dirname, 'roms');
const MEDIA_DIR = path.join(__dirname, 'media');

const extSystemName = {
  nes: 'NES', smc: 'SNES', sfc: 'SNES', gba: 'GBA', gb: 'Game Boy', gbc: 'GBC',
  md: 'Genesis', gen: 'Genesis', n64: 'N64', z64: 'N64', v64: 'N64',
  nds: 'NDS', sms: 'Master System', gg: 'Game Gear', pce: 'TurboGrafx-16', sgx: 'TurboGrafx-16',
  lnx: 'Lynx', a26: 'Atari 2600', a78: 'Atari 7800',
  iso: 'PlayStation', cue: 'PlayStation', img: 'PlayStation', bin: 'PlayStation',
  psx: 'PlayStation'
};

function cleanGameName(filename) {
  let name = filename.replace(/\.[^.]+$/, '');
  name = name.replace(/\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '');
  name = name.replace(/ [!]+/g, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  name = name.replace(/ v[\d.]+$/i, '').replace(/ Rev \d+$/i, '');
  return name || filename.replace(/\.[^.]+$/, '');
}

function findBoxArt(romName) {
  const MEDIA_DIRS = ['box2d', 'box3d', 'screenshots', 'wheel', 'mix'];
  const base = romName.replace(/\.[^.]+$/, '');
  const clean = cleanGameName(romName);

  function norm(s) { return s.replace(/[^a-z0-9]/g, '').toLowerCase(); }
  const nBase = norm(base);
  const nClean = norm(clean);

  for (const dir of MEDIA_DIRS) {
    const dirPath = path.join(MEDIA_DIR, dir);
    if (!fs.existsSync(dirPath)) continue;
    let files;
    try { files = fs.readdirSync(dirPath); } catch(e) { continue; }

    for (const ext of ['.png', '.jpg', '.jpeg']) {
      const byBase = base + ext;
      const byClean = clean + ext;
      if (files.some(f => f.toLowerCase() === byBase.toLowerCase())) {
        return '/media/' + dir + '/' + encodeURIComponent(base) + ext;
      }
      if (byClean !== byBase && files.some(f => f.toLowerCase() === byClean.toLowerCase())) {
        return '/media/' + dir + '/' + encodeURIComponent(clean) + ext;
      }
    }

    for (const file of files) {
      const fileBase = file.replace(/\.[^.]+$/, '');
      const nFile = norm(fileBase);
      if (nFile === nBase || nFile === nClean) {
        const ext = path.extname(file);
        return '/media/' + dir + '/' + encodeURIComponent(fileBase) + ext;
      }
    }
  }
  return null;
}

function getGames() {
  const roms = fs.readdirSync(ROMS_DIR).filter(f => fs.statSync(path.join(ROMS_DIR, f)).isFile());
  const games = roms.map(f => {
    const ext = path.extname(f).toLowerCase().replace('.', '');
    return {
      name: cleanGameName(f),
      filename: f,
      system: extSystemName[ext] || 'Unknown',
      boxart: findBoxArt(f)
    };
  });
  const systems = [...new Set(games.map(g => g.system))].sort();
  return { games, systems };
}

const romStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, ROMS_DIR),
  filename: (req, file, cb) => cb(null, file.originalname)
});

app.use(express.static(path.join(__dirname, 'public')));
app.use('/roms', express.static(ROMS_DIR));
app.use('/media', express.static(MEDIA_DIR));

const uploadRom = multer({
  storage: romStorage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.nes', '.smc', '.sfc', '.gba', '.gb', '.gbc', '.md', '.gen', '.zip', '.n64', '.z64', '.v64', '.nds', '.gbc', '.sms', '.gg', '.pce', '.sgx', '.lnx', '.j64', '.jag', '.iso', '.cue', '.img', '.bin', '.a26', '.a78', '.rom'];
    cb(null, allowed.includes(ext));
  }
}).single('rom');

app.post('/api/upload', (req, res) => {
  uploadRom(req, res, (err) => {
    if (err) return res.status(400).json({ error: 'Upload failed' });
    if (!req.file) return res.status(400).json({ error: 'Invalid file type' });
    res.json({ name: req.file.filename, size: req.file.size });
  });
});

app.get('/api/roms', (req, res) => res.json(getGames()));

app.get('/api/debug', (req, res) => {
  const dirs = ['box2d', 'box3d', 'screenshots', 'wheel', 'mix'];
  const media = {};
  for (const d of dirs) {
    const p = path.join(MEDIA_DIR, d);
    try { media[d] = fs.readdirSync(p); } catch(e) { media[d] = []; }
  }
  const roms = fs.readdirSync(ROMS_DIR).filter(f => fs.statSync(path.join(ROMS_DIR, f)).isFile());
  res.json({ roms, media, matches: getGames().games.map(g => ({ file: g.filename, boxart: g.boxart })) });
});

app.delete('/api/roms/:name', (req, res) => {
  const filePath = path.join(ROMS_DIR, req.params.name);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

app.listen(PORT, () => {
  console.log('ROM Player running at http://localhost:' + PORT);
  console.log('Place Skraper output in media/ folder (box2d/, box3d/, screenshots/, etc.)');
});
