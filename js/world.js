/* =========================================================
   WORLD — o Carpe Diem explorável
   Mapa, zonas, móveis, colisões, NPCs e iluminação neon.
   ========================================================= */
(function () {
  const CD = (window.CD = window.CD || {});
  const { rr, circ, ell, shade } = CD.util;
  const PI = Math.PI;

  const W = 1800, H = 1200;

  /* ---------- zonas (piso + nome) ---------- */
  const ZONES = [
    { name: 'Bar', x: 24, y: 40, w: 716, h: 310, floor: 'wood' },
    { name: 'Pista de Dança', x: 740, y: 40, w: 580, h: 560, floor: 'concrete' },
    { name: 'Banheiros', x: 1320, y: 40, w: 456, h: 306, floor: 'tile' },
    { name: 'Mesas', x: 24, y: 350, w: 716, h: 480, floor: 'checker' },
    { name: 'Bistrô', x: 740, y: 600, w: 580, h: 240, floor: 'concrete' },
    { name: 'Área Reservada (VIP)', x: 1320, y: 346, w: 456, h: 484, floor: 'velvet' },
    { name: 'Lounge dos Sofás', x: 24, y: 830, w: 716, h: 346, floor: 'carpet' },
    { name: 'Entrada', x: 740, y: 840, w: 580, h: 336, floor: 'stone' },
    { name: 'Lounge das Poltronas', x: 1320, y: 830, w: 456, h: 346, floor: 'carpet2' },
  ];
  const DANCE = { x: 770, y: 150, w: 520, h: 420 };

  /* ---------- paredes ---------- */
  const WALLS = [
    { x: 0, y: 0, w: W, h: 40, top: true },
    { x: 0, y: 0, w: 24, h: H }, { x: W - 24, y: 0, w: 24, h: H },
    { x: 0, y: H - 24, w: W, h: 24 },
    // banheiros
    { x: 1320, y: 330, w: 70, h: 16 }, { x: 1460, y: 330, w: 180, h: 16 }, { x: 1710, y: 330, w: 66, h: 16 },
    { x: 1320, y: 40, w: 16, h: 306 }, { x: 1544, y: 40, w: 12, h: 290 },
  ];
  // grades da área VIP (metal + rede, como na foto)
  const RAILS = [
    { x: 1336, y: 400, w: 440, h: 8 },
    { x: 1336, y: 400, w: 8, h: 160 }, { x: 1336, y: 660, w: 8, h: 150 },
    { x: 1336, y: 802, w: 440, h: 8 },
  ];

  /* ---------- móveis: type, retângulo (sólido) ---------- */
  const F = [];
  const add = (type, x, y, w, h, extra) => F.push(Object.assign({ type, x, y, w, h, solid: true }, extra || {}));
  // Bar
  add('shelf', 60, 40, 560, 44);
  add('fridge', 640, 40, 48, 56);
  add('counter', 60, 190, 500, 46);
  for (let i = 0; i < 8; i++) add('stool', 90 + i * 60, 252, 0, 0, { solid: false });
  // Pista
  add('dj', 930, 44, 160, 64);
  add('speaker', 860, 44, 52, 60); add('speaker', 1108, 44, 52, 60);
  add('speaker', 744, 500, 22, 60); add('speaker', 1294, 500, 22, 60);
  // Banheiros
  add('stall', 1350, 40, 80, 92); add('stall', 1440, 40, 80, 92);
  add('stall', 1572, 40, 80, 92); add('stall', 1662, 40, 80, 92);
  add('sink', 1336, 190, 36, 90); add('sink', 1738, 190, 38, 90);
  // Mesas
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) add('table', 150 + i * 220 - 24, 450 + j * 140 - 24, 48, 48);
  // Bistrô
  [[860, 680], [1020, 720], [1180, 680], [940, 800], [1110, 800]].forEach((p) => add('hitable', p[0] - 16, p[1] - 16, 32, 32));
  // VIP
  add('sofaH', 1420, 420, 260, 40);
  add('sofaV', 1720, 480, 44, 280);
  add('lowtable', 1520, 540, 90, 44); add('lowtable', 1520, 680, 90, 44);
  add('armchair', 1400, 590, 44, 44); add('armchair', 1400, 700, 44, 44);
  add('plant', 1740, 420, 30, 30);
  // Lounge dos sofás
  add('sofaH', 90, 1128, 260, 44); add('sofaH', 420, 1128, 260, 44);
  add('sofaV', 28, 880, 44, 220);
  add('lowtable', 180, 1030, 100, 46); add('lowtable', 500, 1030, 100, 46);
  add('armchair', 150, 900, 46, 46); add('armchair', 320, 900, 46, 46); add('armchair', 600, 900, 46, 46);
  add('plant', 690, 850, 30, 30); add('plant', 30, 1130, 30, 30);
  // Entrada
  add('stand', 1150, 1040, 70, 34);
  add('plant', 750, 1130, 30, 30); add('plant', 1280, 1130, 30, 30);
  // Lounge das poltronas
  [[1440, 930], [1650, 930], [1440, 1080], [1650, 1080]].forEach((p) => {
    add('roundtable', p[0] - 18, p[1] - 18, 36, 36);
    add('armchair', p[0] - 74, p[1] - 22, 44, 44); add('armchair', p[0] + 30, p[1] - 22, 44, 44);
  });

  const SOLIDS = [].concat(WALLS, RAILS, F.filter((f) => f.solid));

  /* ---------- pontos onde objetos podem ser escondidos ---------- */
  const SPOTS = [];
  F.forEach((f) => {
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    const s = (x, y, where) => SPOTS.push({ x, y, where });
    switch (f.type) {
      case 'shelf': for (let i = 0; i < 4; i++) s(f.x + 70 + i * 140, f.y + 40, 'prateleira do bar'); break;
      case 'counter': for (let i = 0; i < 5; i++) s(f.x + 50 + i * 100, f.y + 26, 'balcão'); break;
      case 'table': case 'hitable': case 'roundtable': case 'lowtable': s(cx, cy + 6, 'mesa'); break;
      case 'sofaH': s(f.x + 60, cy + 6, 'sofá'); s(f.x + f.w - 60, cy + 6, 'sofá'); break;
      case 'sofaV': s(cx, f.y + 60, 'sofá'); s(cx, f.y + f.h - 50, 'sofá'); break;
      case 'armchair': s(cx, cy + 6, 'poltrona'); break;
      case 'sink': s(cx, cy + 8, 'pia do banheiro'); break;
      case 'stand': s(cx, cy + 6, 'recepção'); break;
      case 'dj': s(f.x + 30, f.y + 56, 'cabine do DJ'); s(f.x + f.w - 30, f.y + 56, 'cabine do DJ'); break;
      case 'fridge': s(cx, f.y + f.h + 4, 'geladeira'); break;
      case 'plant': s(cx, cy + 10, 'vaso de planta'); break;
    }
  });
  // alguns no chão da pista e na entrada
  [[820, 200], [1240, 200], [820, 540], [1240, 540], [1030, 380], [1500, 230], [1650, 230], [830, 940], [1220, 940]].forEach((p) => SPOTS.push({ x: p[0], y: p[1], where: 'chão' }));

  /* ---------- colisão ---------- */
  const HW = 8, HH = 5; // meia-caixa de colisão nos pés
  function collides(x, y) {
    if (x - HW < 0 || x + HW > W || y - HH * 2 < 0 || y > H) return true;
    for (let i = 0; i < SOLIDS.length; i++) {
      const s = SOLIDS[i];
      if (x - HW < s.x + s.w && x + HW > s.x && y - HH * 2 < s.y + s.h && y > s.y) return true;
    }
    return false;
  }
  /** Move com colisão separada por eixo. Retorna true se bateu. */
  function move(e, dx, dy) {
    let hit = false;
    if (dx) { if (!collides(e.x + dx, e.y)) e.x += dx; else hit = true; }
    if (dy) { if (!collides(e.x, e.y + dy)) e.y += dy; else hit = true; }
    return hit;
  }
  function randomPoint(area) {
    const a = area || { x: 30, y: 50, w: W - 60, h: H - 80 };
    for (let i = 0; i < 80; i++) {
      const x = a.x + 20 + Math.random() * (a.w - 40), y = a.y + 25 + Math.random() * (a.h - 40);
      if (!collides(x, y) && !collides(x + 14, y) && !collides(x - 14, y) && !collides(x, y + 12)) return { x, y };
    }
    return { x: 1030, y: 1080 };
  }
  function zoneAt(x, y) {
    for (const z of ZONES) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z;
    return null;
  }

  /* =========================================================
     RENDER ESTÁTICO (pré-desenhado uma única vez)
     ========================================================= */
  let staticCanvas = null;
  function seeded(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

  function drawFloor(c, z) {
    const r = seeded(z.x * 7 + z.y);
    c.save(); c.beginPath(); c.rect(z.x, z.y, z.w, z.h); c.clip();
    switch (z.floor) {
      case 'wood':
        for (let y = z.y; y < z.y + z.h; y += 16) for (let x = z.x - (y / 16 % 2) * 40; x < z.x + z.w; x += 80) {
          c.fillStyle = shade('#4a2a18', (r() - 0.5) * 0.25); c.fillRect(x, y, 79, 15);
        }
        break;
      case 'checker':
        for (let y = z.y; y < z.y + z.h; y += 32) for (let x = z.x; x < z.x + z.w; x += 32) {
          c.fillStyle = ((x - z.x) / 32 + (y - z.y) / 32) % 2 ? '#d8d2e8' : '#1b1530'; c.fillRect(x, y, 32, 32);
        }
        c.fillStyle = 'rgba(60,0,90,.35)'; c.fillRect(z.x, z.y, z.w, z.h);
        break;
      case 'stone': // pedras pretas e brancas da fachada
        c.fillStyle = '#f0f0f0'; c.fillRect(z.x, z.y, z.w, z.h);
        for (let y = z.y; y < z.y + z.h; y += 30) for (let x = z.x; x < z.x + z.w; x += 36) {
          c.fillStyle = shade('#1d1d24', r() * 0.15); c.beginPath();
          const jx = () => (r() - 0.5) * 6;
          c.moveTo(x + 3 + jx(), y + 3 + jx()); c.lineTo(x + 33 + jx(), y + 2 + jx()); c.lineTo(x + 33 + jx(), y + 27 + jx()); c.lineTo(x + 3 + jx(), y + 28 + jx());
          c.closePath(); c.fill();
        }
        break;
      case 'tile':
        c.fillStyle = '#cdd3dd'; c.fillRect(z.x, z.y, z.w, z.h);
        c.strokeStyle = '#aab2c0'; c.lineWidth = 1;
        for (let x = z.x; x < z.x + z.w; x += 24) { c.beginPath(); c.moveTo(x, z.y); c.lineTo(x, z.y + z.h); c.stroke(); }
        for (let y = z.y; y < z.y + z.h; y += 24) { c.beginPath(); c.moveTo(z.x, y); c.lineTo(z.x + z.w, y); c.stroke(); }
        break;
      case 'velvet':
        c.fillStyle = '#4c0a1f'; c.fillRect(z.x, z.y, z.w, z.h);
        c.strokeStyle = 'rgba(255,190,60,.25)'; c.lineWidth = 2;
        for (let i = -z.h; i < z.w; i += 40) { c.beginPath(); c.moveTo(z.x + i, z.y); c.lineTo(z.x + i + z.h, z.y + z.h); c.stroke(); }
        break;
      case 'carpet': case 'carpet2':
        c.fillStyle = z.floor === 'carpet' ? '#2a0f3d' : '#13224a'; c.fillRect(z.x, z.y, z.w, z.h);
        c.fillStyle = z.floor === 'carpet' ? 'rgba(255,80,180,.12)' : 'rgba(80,200,255,.12)';
        for (let y = z.y; y < z.y + z.h; y += 40) for (let x = z.x; x < z.x + z.w; x += 40) {
          c.beginPath(); c.moveTo(x + 20, y + 4); c.lineTo(x + 36, y + 20); c.lineTo(x + 20, y + 36); c.lineTo(x + 4, y + 20); c.fill();
        }
        break;
      default:
        c.fillStyle = '#211a33'; c.fillRect(z.x, z.y, z.w, z.h);
        for (let i = 0; i < 200; i++) { c.fillStyle = 'rgba(255,255,255,' + r() * 0.04 + ')'; c.fillRect(z.x + r() * z.w, z.y + r() * z.h, 3, 3); }
    }
    c.restore();
  }

  function drawWall(c, w) {
    c.fillStyle = '#1f2f8f'; c.fillRect(w.x, w.y, w.w, w.h);
    c.fillStyle = '#f2c230'; // detalhes amarelos da fachada
    if (w.top) {
      c.fillRect(0, 30, W, 6); c.fillRect(0, 22, W, 3);
      const r = seeded(42);
      for (let x = 40; x < W - 40; x += 70 + r() * 60) { // quadros nas paredes
        if ((x > 930 && x < 1100)) continue;
        c.fillStyle = '#111'; c.fillRect(x, 3, 22, 17);
        c.fillStyle = ['#ff4fa3', '#2ec5ff', '#ffc233', '#a24bff', '#eee'][Math.floor(r() * 5)]; c.fillRect(x + 3, 6, 16, 11);
        c.fillStyle = 'rgba(0,0,0,.5)'; circ(c, x + 11, 10, 3); c.fill(); c.fillRect(x + 6, 13, 10, 4);
      }
    } else {
      c.fillStyle = '#f2c230';
      if (w.w > w.h) c.fillRect(w.x, w.y, w.w, 3); else c.fillRect(w.x + w.w - 3, w.y, 3, w.h);
    }
  }

  function drawRail(c, r) {
    c.fillStyle = '#111'; c.fillRect(r.x, r.y, r.w, r.h);
    c.strokeStyle = 'rgba(200,200,220,.6)'; c.lineWidth = 1;
    const len = Math.max(r.w, r.h);
    for (let i = 0; i < len; i += 6) {
      c.beginPath();
      if (r.w > r.h) { c.moveTo(r.x + i, r.y); c.lineTo(r.x + i + 6, r.y + r.h); } else { c.moveTo(r.x, r.y + i); c.lineTo(r.x + r.w, r.y + i + 6); }
      c.stroke();
    }
    c.fillStyle = '#555';
    for (let i = 0; i <= len; i += 50) { if (r.w > r.h) c.fillRect(r.x + i - 2, r.y - 2, 4, r.h + 4); else c.fillRect(r.x - 2, r.y + i - 2, r.w + 4, 4); }
  }

  function drawFurniture(c, f) {
    const { x, y, w, h } = f, cx = x + w / 2, cy = y + h / 2;
    switch (f.type) {
      case 'shelf': {
        c.fillStyle = '#7a4a2c'; c.fillRect(x, y, w, h); // tijolinho
        c.fillStyle = '#5a321c'; for (let i = 0; i < w; i += 14) c.fillRect(x + i, y + (i / 14 % 2) * 6, 1, h);
        c.fillStyle = '#2a1a10'; c.fillRect(x, y + 20, w, 4); c.fillRect(x, y + h - 5, w, 5);
        const cols = ['#2fbf71', '#ffc233', '#ff7a2e', '#e6e6e6', '#8a2be2', '#c0392b', '#3a86ff'];
        for (let i = 6; i < w - 6; i += 11) {
          c.fillStyle = cols[(i / 11 | 0) % cols.length]; rr(c, x + i, y + 4, 7, 15, 2); c.fill();
          c.fillStyle = cols[(i / 11 + 3 | 0) % cols.length]; rr(c, x + i, y + 25, 7, 13, 2); c.fill();
        }
        break;
      }
      case 'fridge':
        c.fillStyle = '#e9ecf3'; rr(c, x, y, w, h, 4); c.fill();
        c.fillStyle = '#4ecdc4'; c.fillRect(x + 6, y + 10, w - 12, h - 20);
        c.fillStyle = '#2a9d8f'; for (let i = 0; i < 3; i++) c.fillRect(x + 8, y + 16 + i * 10, w - 16, 3);
        c.fillStyle = '#d62828'; c.fillRect(x + 4, y + 3, w - 8, 5);
        break;
      case 'counter':
        c.fillStyle = '#3a2416'; c.fillRect(x, y, w, h);
        c.fillStyle = '#5b3a22'; for (let i = 0; i < w; i += 22) c.fillRect(x + i, y + 18, 11, h - 18); // madeira queimada
        c.fillStyle = '#0d0d12'; c.fillRect(x - 4, y, w + 8, 18); // tampo granito
        c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x - 4, y + 2, w + 8, 2);
        break;
      case 'stool':
        c.fillStyle = '#111'; circ(c, x, y, 11); c.fill();
        c.fillStyle = '#6b3fd1'; circ(c, x, y - 2, 9); c.fill();
        break;
      case 'dj':
        c.fillStyle = '#111'; rr(c, x, y, w, h, 6); c.fill();
        c.fillStyle = '#ff2ec4'; c.fillRect(x, y + h - 6, w, 3);
        c.fillStyle = '#333'; circ(c, x + 40, y + 28, 18); c.fill(); circ(c, x + w - 40, y + 28, 18); c.fill();
        c.fillStyle = '#0ff'; circ(c, x + 40, y + 28, 4); c.fill(); circ(c, x + w - 40, y + 28, 4); c.fill();
        c.fillStyle = '#555'; c.fillRect(cx - 16, y + 14, 32, 26);
        break;
      case 'speaker':
        c.fillStyle = '#151515'; rr(c, x, y, w, h, 4); c.fill();
        c.fillStyle = '#2b2b2b'; circ(c, cx, y + h * 0.35, Math.min(w, h) * 0.3); c.fill(); circ(c, cx, y + h * 0.75, Math.min(w, h) * 0.2); c.fill();
        break;
      case 'stall':
        c.fillStyle = '#7e8aa2'; c.fillRect(x, y, w, h);
        c.fillStyle = '#5f6a80'; c.fillRect(x + 4, y + h - 10, w - 8, 10);
        c.fillStyle = '#f4f4f4'; ell(c, cx, y + 36, 12, 15); c.fill();
        c.fillStyle = '#9ad'; ell(c, cx, y + 38, 7, 9); c.fill();
        break;
      case 'sink':
        c.fillStyle = '#e8e8ee'; c.fillRect(x, y, w, h);
        c.fillStyle = '#aaccee'; for (let i = 0; i < 2; i++) { ell(c, cx, y + 24 + i * 42, w / 2 - 6, 12); c.fill(); }
        c.fillStyle = '#bbb'; c.fillRect(f.x < 1500 ? x + 2 : x + w - 6, y + 14, 4, h - 28);
        break;
      case 'table': case 'roundtable':
        c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, cx, cy + 6, w / 2, h / 2.6); c.fill();
        for (let a = 0; a < 4; a++) { // cadeiras
          const ax = cx + Math.cos(a * PI / 2 + PI / 4) * (w * 0.78), ay = cy + Math.sin(a * PI / 2 + PI / 4) * (h * 0.7);
          if (f.type === 'table') { c.fillStyle = '#121212'; rr(c, ax - 9, ay - 9, 18, 18, 4); c.fill(); }
        }
        c.fillStyle = '#5a3420'; circ(c, cx, cy, w / 2); c.fill();
        c.fillStyle = '#7a4a2c'; circ(c, cx, cy - 2, w / 2 - 3); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 2; circ(c, cx, cy - 2, w / 2 - 8); c.stroke();
        break;
      case 'hitable':
        c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, cx, cy + 6, 16, 6); c.fill();
        c.fillStyle = '#111'; circ(c, cx, cy, 16); c.fill();
        c.fillStyle = '#2b2b2b'; circ(c, cx, cy - 1, 13); c.fill();
        break;
      case 'lowtable':
        c.fillStyle = 'rgba(0,0,0,.4)'; rr(c, x + 2, y + 6, w, h, 6); c.fill();
        c.fillStyle = '#1a1a1a'; rr(c, x, y, w, h, 6); c.fill();
        c.fillStyle = 'rgba(255,255,255,.08)'; rr(c, x + 4, y + 4, w - 8, h - 8, 4); c.fill();
        break;
      case 'sofaH': case 'sofaV': {
        const col = f.y > 800 ? '#7b2cbf' : '#b5174b';
        c.fillStyle = shade(col, -0.35); rr(c, x, y, w, h, 10); c.fill();
        c.fillStyle = col;
        const n = Math.round(Math.max(w, h) / 65);
        for (let i = 0; i < n; i++) {
          if (f.type === 'sofaH') rr(c, x + 6 + i * (w - 12) / n, y + (f.y > 800 ? 4 : 12), (w - 12) / n - 4, h - 16, 6);
          else rr(c, x + (f.x > 1500 ? 4 : 12), y + 6 + i * (h - 12) / n, w - 16, (h - 12) / n - 4, 6);
          c.fill();
        }
        break;
      }
      case 'armchair':
        c.fillStyle = '#3a0d2a'; rr(c, x, y, w, h, 10); c.fill();
        c.fillStyle = '#d9367a'; rr(c, x + 6, y + 8, w - 12, h - 12, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.15)'; rr(c, x + 9, y + 10, w - 18, 6, 3); c.fill();
        break;
      case 'plant':
        c.fillStyle = '#6b3b1f'; rr(c, x + 5, y + 12, w - 10, h - 12, 4); c.fill();
        c.fillStyle = '#1f9d55';
        for (let i = 0; i < 7; i++) { const a = i * 0.9; ell(c, cx + Math.cos(a) * 9, y + 8 + Math.sin(a) * 7, 8, 5); c.fill(); }
        c.fillStyle = '#38c172'; circ(c, cx, y + 6, 6); c.fill();
        break;
      case 'stand':
        c.fillStyle = '#1f2f8f'; rr(c, x, y, w, h, 4); c.fill();
        c.fillStyle = '#f2c230'; c.fillRect(x, y, w, 5);
        c.fillStyle = '#eee'; c.fillRect(x + 10, y + 10, 24, 14);
        break;
    }
  }

  function buildStatic() {
    staticCanvas = document.createElement('canvas');
    staticCanvas.width = W; staticCanvas.height = H;
    const c = staticCanvas.getContext('2d');
    c.fillStyle = '#0b0614'; c.fillRect(0, 0, W, H);
    ZONES.forEach((z) => drawFloor(c, z));
    // tapete de entrada + porta
    c.fillStyle = '#b5174b'; rr(c, 960, 1080, 120, 90, 6); c.fill();
    c.fillStyle = '#f2c230'; c.fillRect(966, 1086, 108, 3); c.fillRect(966, 1161, 108, 3);
    F.forEach((f) => drawFurniture(c, f));
    RAILS.forEach((r) => drawRail(c, r));
    WALLS.forEach((w) => drawWall(c, w));
    // porta principal na parede de baixo
    c.fillStyle = '#3a2416'; c.fillRect(970, H - 24, 100, 24);
    c.fillStyle = '#f2c230'; c.fillRect(966, H - 26, 108, 4); c.fillRect(1018, H - 22, 3, 20);
    // portas dos banheiros + placas
    c.font = 'bold 16px Fredoka, sans-serif'; c.textAlign = 'center';
    c.fillStyle = '#ff6fb5'; c.fillText('♀', 1425, 325); c.fillStyle = '#6fc3ff'; c.fillText('♂', 1675, 325);
    // espelhos dos banheiros
    c.fillStyle = 'rgba(180,220,255,.5)'; c.fillRect(1324, 190, 10, 90); c.fillRect(1766, 190, 10, 90);
  }

  /* =========================================================
     RENDER DINÂMICO
     ========================================================= */
  const DANCE_COLORS = ['#ff2ec4', '#7b2cff', '#2ec5ff', '#ff3355', '#ffc233', '#1a0b2e'];

  function drawDynamic(c, t, view) {
    // pista de LED
    const tile = 40;
    for (let ty = 0; ty < DANCE.h / tile; ty++) for (let tx = 0; tx < DANCE.w / tile; tx++) {
      const x = DANCE.x + tx * tile, y = DANCE.y + ty * tile;
      if (x > view.x + view.w || x + tile < view.x || y > view.y + view.h || y + tile < view.y) continue;
      const v = Math.sin(tx * 0.7 + t * 2) + Math.cos(ty * 0.9 - t * 1.6) + Math.sin((tx + ty) * 0.4 + t * 3);
      const idx = Math.floor((v + 3) * 1.4 + Math.floor(t * 2)) % DANCE_COLORS.length;
      c.fillStyle = DANCE_COLORS[idx]; c.globalAlpha = 0.75; c.fillRect(x + 1, y + 1, tile - 2, tile - 2);
    }
    c.globalAlpha = 1;
    c.strokeStyle = '#ff2ec4'; c.lineWidth = 3; c.strokeRect(DANCE.x, DANCE.y, DANCE.w, DANCE.h);

    // letreiros neon
    neon(c, 'CARPE DIEM', 1030, 135, 26, '#2ec5ff', t);
    neon(c, 'BAR', 380, 140, 20, '#ff4fa3', t + 1);
    neon(c, 'VIP', 1550, 395, 18, '#ffc233', t + 2);
    neon(c, 'LOUNGE', 380, 860, 16, '#a24bff', t + 3);
    neon(c, 'BANHEIROS', 1550, 370, 13, '#7df9ff', t + 4);
    neon(c, 'ENTRADA', 1030, 1060, 16, '#ffc233', t + 5);

    // céu estrelado sobre o bar (como na foto)
    for (let i = 0; i < 60; i++) {
      const sx = 40 + ((i * 97) % 680), sy = 100 + ((i * 53) % 80);
      c.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.5 * Math.abs(Math.sin(t * 2 + i))) + ')';
      c.fillRect(sx, sy, 2, 2);
    }
  }

  function neon(c, text, x, y, size, color, t) {
    const fl = Math.sin(t * 23) > 0.96 ? 0.4 : 1;
    c.save();
    c.font = 'bold ' + size + 'px "Press Start 2P", Fredoka, monospace';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = color; c.shadowBlur = 18 * fl; c.fillStyle = color; c.globalAlpha = fl;
    c.fillText(text, x, y);
    c.shadowBlur = 0; c.fillStyle = '#fff'; c.globalAlpha = 0.6 * fl; c.fillText(text, x, y);
    c.restore();
  }

  /* ---------- luzes ---------- */
  const LIGHTS = [];
  for (let i = 0; i < 5; i++) LIGHTS.push({ x: 110 + i * 110, y: 170, r: 120, color: '#ffb347' });
  LIGHTS.push({ x: 1030, y: 360, r: 330, color: '#ff2ec4', move: 1 });
  LIGHTS.push({ x: 900, y: 300, r: 200, color: '#2ec5ff', move: 2 });
  LIGHTS.push({ x: 1550, y: 600, r: 230, color: '#ff3355' });
  LIGHTS.push({ x: 1550, y: 190, r: 220, color: '#e8f4ff' });
  LIGHTS.push({ x: 370, y: 590, r: 300, color: '#a24bff' });
  LIGHTS.push({ x: 370, y: 1010, r: 260, color: '#ff4fa3' });
  LIGHTS.push({ x: 1030, y: 1000, r: 260, color: '#ffc233' });
  LIGHTS.push({ x: 1030, y: 720, r: 220, color: '#7b2cff' });
  LIGHTS.push({ x: 1550, y: 1000, r: 260, color: '#2ec5ff' });

  let lightCanvas = null;
  /** Escurece o ambiente e "recorta" as luzes. Desenhado em coordenadas de tela. */
  function drawLighting(c, t, view, zoom, extra) {
    const lw = Math.ceil(view.w / 2), lh = Math.ceil(view.h / 2);
    if (!lightCanvas) lightCanvas = document.createElement('canvas');
    if (lightCanvas.width !== lw || lightCanvas.height !== lh) { lightCanvas.width = lw; lightCanvas.height = lh; }
    const l = lightCanvas.getContext('2d');
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, lw, lh);
    l.fillStyle = 'rgba(6,0,18,0.62)'; l.fillRect(0, 0, lw, lh);
    l.globalCompositeOperation = 'destination-out';
    const all = LIGHTS.map((L) => lightPos(L, t)).concat(extra || []);
    for (const L of all) {
      const x = (L.x - view.x) / 2, y = (L.y - view.y) / 2, r = L.r / 2;
      if (x + r < 0 || y + r < 0 || x - r > lw || y - r > lh) continue;
      const g = l.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g; l.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.drawImage(lightCanvas, view.x, view.y, view.w, view.h);
    // brilho colorido aditivo
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const L of all) {
      if (!L.color) continue;
      if (L.x + L.r < view.x || L.y + L.r < view.y || L.x - L.r > view.x + view.w || L.y - L.r > view.y + view.h) continue;
      const g = c.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      g.addColorStop(0, L.color + '30'); g.addColorStop(1, L.color + '00');
      c.fillStyle = g; c.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    c.restore();
  }
  function lightPos(L, t) {
    if (L.move === 1) return { x: 1030 + Math.cos(t * 0.8) * 180, y: 360 + Math.sin(t * 1.1) * 140, r: L.r, color: ['#ff2ec4', '#2ec5ff', '#ffc233'][Math.floor(t / 2) % 3] };
    if (L.move === 2) return { x: 1030 + Math.sin(t * 1.3) * 220, y: 360 + Math.cos(t * 0.9) * 150, r: L.r, color: L.color };
    return L;
  }

  /* =========================================================
     NPC — pessoas circulando pelo Carpe Diem
     ========================================================= */
  class NPC {
    constructor(look, x, y, opts) {
      opts = opts || {};
      Object.assign(this, { look, x, y, dir: 'down', walk: Math.random() * 6, moving: false, expr: 'normal', jump: 0 });
      this.speed = opts.speed || 45 + Math.random() * 35;
      this.mode = opts.mode || 'wander';
      this.area = opts.area || null;
      this.wait = Math.random() * 2;
      this.target = null; this.stuck = 0; this.bubble = null; this.bubbleT = 0;
      this.off = Math.random() * 10;
    }
    say(text, dur) { this.bubble = text; this.bubbleT = dur || 3; }
    goTo(p, mode) { this.target = p; this.wait = 0; this.mode = mode || 'walkto'; }
    update(dt, t) {
      if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble = null; }
      this.jump = 0;
      if (this.frozen) { this.moving = false; return; }
      if (this.mode === 'dance') {
        this.moving = false;
        this.jump = Math.abs(Math.sin(t * 5 + this.off)) * 4;
        this.dir = ['down', 'left', 'down', 'right'][Math.floor(t * 1.2 + this.off) % 4];
        return;
      }
      if (this.wait > 0) { this.wait -= dt; this.moving = false; return; }
      if (!this.target) this.target = randomPoint(this.area);
      const dx = this.target.x - this.x, dy = this.target.y - this.y, d = Math.hypot(dx, dy);
      if (d < 5) {
        this.target = null; this.moving = false;
        if (this.mode === 'walkto') { this.mode = this.after || 'wander'; this.after = null; }
        this.wait = 1 + Math.random() * 3;
        return;
      }
      const sp = this.speed * dt;
      const hit = move(this, (dx / d) * sp, (dy / d) * sp);
      if (hit) { this.stuck += dt; if (this.stuck > 0.5) { this.stuck = 0; this.target = this.mode === 'walkto' ? this.target : null; if (this.mode === 'walkto') { this.x += (Math.random() - 0.5) * 2; } this.wait = 0.2; } }
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      this.walk += dt * 10; this.moving = true;
    }
    draw(c, t) {
      CD.drawPerson(c, { x: this.x, y: this.y, look: this.look, dir: this.dir, walk: this.walk, moving: this.moving, expr: this.expr, t: t + this.off, jump: this.jump });
    }
  }

  CD.World = {
    W, H, ZONES, DANCE, SPOTS, FURNITURE: F,
    SPAWN: { x: 1030, y: 1120 },
    get staticCanvas() { if (!staticCanvas) buildStatic(); return staticCanvas; },
    rebuild: buildStatic,
    collides, move, randomPoint, zoneAt, drawDynamic, drawLighting, NPC,
  };
})();
