/* =========================================================
   ART — todos os desenhos do jogo são feitos em Canvas.
   Personagens, bebidas, armadilhas, corações e balões.
   Para usar sprites reais, substitua CD.drawPerson / drawDrink
   por drawImage() com arquivos de /assets.
   ========================================================= */
(function () {
  const CD = (window.CD = window.CD || {});
  const PI = Math.PI;

  /* ---------- utilitários de forma ---------- */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, PI * 2); };
  const ell = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, PI * 2); };

  /** Clareia (amt>0) ou escurece (amt<0) uma cor hex. */
  function shade(hex, amt) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
    const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return 'rgb(' + n.map(f).join(',') + ')';
  }
  CD.util = { rr, circ, ell, shade };

  /* ---------- as duas lendas ---------- */
  CD.LOOKS = {
    // Lauricia: vestido preto longo, jaqueta de couro, choker, cabelo PRETO liso, sem óculos
    lauricia: {
      skin: '#f2cdb3', hair: '#121016', hairHi: '#34303e', hairStyle: 'long',
      outfit: 'dress', main: '#141218', jacket: '#23222b', choker: true,
      lips: '#c23a5c', shoes: '#0b0b0b', serious: true, earrings: true, fem: true, iris: '#4a2a1a',
      metal: '#dfe4ec', // acessórios de prata
    },
    // Naty: cabelo cacheado volumoso, óculos escuros, cropped preto, jeans claro
    naty: {
      skin: '#c08259', hair: '#3a2214', hairHi: '#a8693a', hairStyle: 'curly',
      outfit: 'crop', main: '#111111', pants: '#bcc6d6', glasses: true,
      lips: '#c7505e', shoes: '#f1f1f1', necklace: true, fem: true, earrings: true,
      metal: '#ffd166', lens: '#3a1530', // dourado + lente degradê
    },
  };

  /* ---------- aparência aleatória (NPCs) ---------- */
  const SKINS = ['#f1c7a5', '#e0a982', '#c98b66', '#a9704b', '#8a5536', '#6b3f27', '#f5d2b8'];
  const HAIRS = ['#121016', '#2b1a10', '#4a2e18', '#7a4b23', '#c9a25a', '#1d1d1d', '#5b1f2b'];
  const SHIRTS = ['#e63946', '#2a9d8f', '#f4a261', '#3a86ff', '#8338ec', '#ffbe0b', '#06d6a0', '#ef476f', '#ffffff', '#222222', '#7b2cbf', '#118ab2'];
  const PANTS = ['#1d2b53', '#222', '#3b3b3b', '#5c4033', '#9aa6b8', '#2f3e46'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  CD.randomLook = function (gender) {
    if (gender === 'm') {
      const st = pick(['short', 'short', 'buzz', 'afro', 'cap', 'curlyShort', 'fade']);
      return {
        skin: pick(SKINS), hair: pick(HAIRS), hairStyle: st, outfit: 'shirt',
        main: pick(SHIRTS), pants: pick(PANTS), shoes: pick(['#111', '#eee', '#7a3b1d']),
        capColor: pick(SHIRTS), jacket: Math.random() < 0.25 ? pick(['#222', '#3d405b', '#6d4c41']) : null,
        stripe: Math.random() < 0.3 ? pick(SHIRTS) : null, beard: Math.random() < 0.3,
        lips: '#8f4c45', glasses: Math.random() < 0.08,
      };
    }
    return {
      skin: pick(SKINS), hair: pick(HAIRS), hairHi: '#6b4b3a', hairStyle: pick(['long', 'bun', 'ponytail', 'curly']),
      outfit: Math.random() < 0.6 ? 'dress' : 'crop', main: pick(['#e63946', '#8338ec', '#ff006e', '#3a86ff', '#111', '#f8f8f8', '#06d6a0']),
      pants: pick(PANTS), shoes: '#111', lips: pick(['#c2405e', '#d1495b', '#a83f5a']), earrings: Math.random() < 0.5, fem: true,
      iris: pick(['#3b2314', '#5a3a1a', '#2f5d3a', '#2c4a7a']),
    };
  };

  /* =========================================================
     PERSONAGEM
     o = { x, y, look, dir:'down|up|left|right', walk, moving,
           expr:'normal|happy|sad|dizzy|angry|love', t, scale,
           jump, rot, armsUp, alpha }
     (x, y) = posição dos pés
     ========================================================= */
  CD.drawPerson = function (c, o) {
    const L = o.look, s = o.scale || 1, dir = o.dir || 'down', t = o.t || 0;
    const side = dir === 'left' || dir === 'right';
    const flip = dir === 'left' ? -1 : 1;
    const sw = o.moving ? Math.sin(o.walk || 0) : 0;

    c.save();
    c.translate(o.x, o.y); c.scale(s, s);
    if (o.alpha !== undefined) c.globalAlpha = o.alpha;
    c.fillStyle = 'rgba(0,0,0,.38)'; ell(c, 0, 0, 12 - (o.jump || 0) * 0.15, 4); c.fill();

    const bob = o.moving ? Math.abs(Math.cos(o.walk || 0)) * 1.6 : Math.sin(t * 2.5) * 0.5;
    c.translate(0, -(o.jump || 0) - bob);
    if (o.rot) { c.translate(0, -24); c.rotate(o.rot); c.translate(0, 24); }

    if (dir !== 'up') hairBack(c, L, side, flip, false);
    legs(c, L, side, flip, sw);
    torso(c, L, side, flip, dir);
    arms(c, L, side, flip, sw, o, t);

    // cabeça
    const hx = side ? flip : 0;
    const sg = c.createRadialGradient(hx - 3, -45, 2, hx, -41, 13);
    sg.addColorStop(0, shade(L.skin, 0.12)); sg.addColorStop(1, shade(L.skin, -0.12));
    c.fillStyle = sg; ell(c, hx, -41, 10.6, 11.4); c.fill();
    if (L.fem && !side && dir !== 'up') { // orelhas discretas
      c.fillStyle = L.skin; ell(c, -10.4, -39.5, 1.6, 2.4); c.fill(); ell(c, 10.4, -39.5, 1.6, 2.4); c.fill();
    }

    if (dir === 'up') {
      hairBack(c, L, side, flip, true);
    } else {
      face(c, L, o.expr || 'normal', side, flip, t);
      hairFront(c, L, side, flip);
      if (L.glasses) (L.fem ? catGlasses : glasses)(c, L, side, flip, o.expr);
      if (L.earrings && !side) { // brincos de argola dourada
        c.strokeStyle = L.metal || '#ffd166'; c.lineWidth = 0.9;
        for (const ex of [-10.6, 10.6]) { c.beginPath(); c.arc(ex, -35.6, 1.4, 0, PI * 2); c.stroke(); }
        c.fillStyle = '#fff6c2'; circ(c, -11.1, -34.6, 0.45); c.fill(); circ(c, 10.1, -34.6, 0.45); c.fill();
      }
    }
    if (L.hairStyle === 'cap') capHat(c, L, side, flip, dir);
    c.restore();
  };

  function legs(c, L, side, flip, sw) {
    const legC = L.outfit === 'dress' ? L.skin : (L.pants || '#223');
    for (const k of [-1, 1]) {
      let x = k * 3, lift = 0;
      if (side) x = sw * 4 * k; else lift = Math.max(0, sw * k) * 3;
      c.fillStyle = legC; c.fillRect(x - 2.3, -15, 4.6, 14 - lift);
      c.fillStyle = L.shoes || '#111';
      rr(c, x - 2.8 + (side ? flip : 0), -3.2 - lift, side ? 6 : 5.6, 3.4, 1.4); c.fill();
    }
  }

  function torso(c, L, side, flip, dir) {
    const w = side ? 13 : 16, x0 = -w / 2;
    if (L.outfit === 'dress') {
      c.fillStyle = L.main;
      c.beginPath(); c.moveTo(x0 + 1, -30); c.lineTo(-x0 - 1, -30);
      c.lineTo(-x0 + 1.5, -5); c.quadraticCurveTo(0, -2.5, x0 - 1.5, -5); c.closePath(); c.fill();
      const dg = c.createLinearGradient(x0, 0, -x0, 0); // brilho acetinado
      dg.addColorStop(0, 'rgba(255,255,255,0)'); dg.addColorStop(0.35, 'rgba(255,255,255,.14)'); dg.addColorStop(0.6, 'rgba(255,255,255,0)');
      c.fillStyle = dg; c.fill();
      if (L.fem && dir === 'down') { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x0 + 2, -19, w - 4, 1.4); }
      c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x0 + 2, -22 + i * 3); c.quadraticCurveTo(0, -20 + i * 3, -x0 - 2, -22 + i * 3); c.stroke(); }
      if (dir === 'down') { c.fillStyle = L.skin; c.beginPath(); c.moveTo(-4, -30); c.lineTo(4, -30); c.lineTo(0, -22); c.fill(); }
    } else if (L.outfit === 'crop') {
      c.fillStyle = L.skin; rr(c, x0 + 1, -30, w - 2, 16, 3); c.fill();
      c.fillStyle = L.main; rr(c, x0 + 1, -28, w - 2, 9, 2); c.fill();
      if (!side) { // laços nos ombros
        c.fillStyle = L.main;
        c.beginPath(); c.ellipse(x0 - 1, -27, 3, 2, -0.6, 0, PI * 2); c.fill();
        c.beginPath(); c.ellipse(-x0 + 1, -27, 3, 2, 0.6, 0, PI * 2); c.fill();
      }
      c.fillStyle = L.pants; rr(c, x0 + 1, -17, w - 2, 4, 1); c.fill();
      if (L.fem && !side) { // umbigo, brilho no cropped e botão dourado do jeans
        c.fillStyle = shade(L.skin, -0.25); ell(c, 0, -17.8, 0.5, 0.7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, x0 + 2.5, -27, 3, 6, 1.5); c.fill();
        c.fillStyle = L.metal || '#ffd166'; circ(c, 0, -15, 0.8); c.fill();
      }
    } else {
      c.fillStyle = L.main; rr(c, x0, -30, w, 17, 4); c.fill();
      if (L.stripe) { c.fillStyle = L.stripe; c.fillRect(x0, -24, w, 3); }
      c.fillStyle = L.pants; c.fillRect(x0 + 1, -15, w - 2, 3);
    }
    if (L.jacket) {
      c.fillStyle = L.jacket;
      if (dir === 'down') {
        c.fillRect(x0 - 1, -30, 4.5, L.outfit === 'dress' ? 14 : 16);
        c.fillRect(-x0 - 3.5, -30, 4.5, L.outfit === 'dress' ? 14 : 16);
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x0 + 0.5, -29, 1, 12); c.fillRect(-x0 - 2, -29, 1, 12);
      } else if (dir === 'up') { rr(c, x0 - 1, -30, w + 2, 16, 3); c.fill(); }
      else { rr(c, x0 - 1, -30, w + 2, 15, 3); c.fill(); }
    }
    // pescoço e acessórios
    c.fillStyle = L.skin; c.fillRect(-2.5, -32.5, 5, 3.5);
    const metal = L.metal || '#ffd166';
    if (L.choker) {
      c.fillStyle = '#050505'; c.fillRect(-3.2, -32.5, 6.4, 2);
      if (dir === 'down') { // argolinha e pingente de prata
        c.strokeStyle = metal; c.lineWidth = 0.6; c.beginPath(); c.arc(0, -30.2, 0.9, 0, PI * 2); c.stroke();
        c.fillStyle = metal; c.beginPath(); c.moveTo(0, -29.3); c.lineTo(1, -27.8); c.lineTo(0, -26.3); c.lineTo(-1, -27.8); c.fill();
        c.fillStyle = '#fff'; circ(c, -0.3, -28.2, 0.3); c.fill();
      }
    }
    if (L.jacket && L.metal && dir === 'down') { // tachinhas e zíper de prata na jaqueta
      c.fillStyle = metal;
      for (const sx of [x0 + 1.2, -x0 - 1.2]) for (const sy of [-28, -24, -20]) { circ(c, sx, sy, 0.55); c.fill(); }
    }
    if (L.necklace && dir === 'down') { // corrente dourada com coraçãozinho
      c.strokeStyle = metal; c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(-3.6, -30.5); c.quadraticCurveTo(0, -25.5, 3.6, -30.5); c.stroke();
      heart(c, 0, -26.6, 1.3, metal);
    }
  }

  function arms(c, L, side, flip, sw, o, t) {
    const sleeve = L.jacket || (L.outfit === 'shirt' ? L.main : L.skin);
    const list = side ? [flip] : [-1, 1];
    for (const k of list) {
      c.save();
      c.translate(side ? 0 : k * 9.5, -28.5);
      let ang = side ? sw * 0.7 : -sw * 0.35 * k;
      if (o.armsUp) ang = (side ? -flip : -k) * (PI - 0.45) + Math.sin(t * 12 + k) * 0.18;
      c.rotate(ang);
      c.fillStyle = sleeve; rr(c, -2.3, 0, 4.6, 12, 2); c.fill();
      c.fillStyle = L.skin; circ(c, 0, 13, 2.5); c.fill();
      c.restore();
    }
  }

  function face(c, L, expr, side, flip, t) {
    const fx = side ? flip * 4 : 0;
    const eyes = side ? [fx + 2 * flip] : [-4, 4];
    const blink = (t + (L.skin.charCodeAt(2) % 5)) % 3.8 < 0.12;
    const hideEyes = L.glasses && expr !== 'dizzy';
    c.lineCap = 'round';
    if (!hideEyes) {
      for (const x of eyes) {
        c.fillStyle = '#1a1010'; c.strokeStyle = '#1a1010'; c.lineWidth = 1.6;
        if (expr === 'happy') { c.beginPath(); c.arc(x, -39, 2.4, PI, 0); c.stroke(); }
        else if (expr === 'dizzy') { c.beginPath(); for (let a = 0; a < 10; a += 0.5) c.lineTo(x + Math.cos(a + t * 8) * a * 0.3, -40 + Math.sin(a + t * 8) * a * 0.3); c.lineWidth = 1; c.stroke(); }
        else if (expr === 'love') heart(c, x, -40.5, 3.4, '#ff2d6f');
        else if (blink) {
          c.beginPath(); c.arc(x, -40.5, 2.4, 0.15, PI - 0.15); c.lineWidth = 1.2; c.stroke();
        } else if (L.fem) {
          const o = side ? flip : Math.sign(x), ix = x + (side ? flip * 0.6 : 0);
          c.fillStyle = '#fff'; ell(c, x, -40, 2.5, 2.3); c.fill();
          c.fillStyle = L.iris || '#3b2314'; circ(c, ix, -39.8, 1.75); c.fill();
          c.fillStyle = '#120808'; circ(c, ix, -39.8, 0.9); c.fill();
          c.fillStyle = '#fff'; circ(c, x + 0.7, -40.7, 0.65); c.fill(); circ(c, x - 0.6, -39.1, 0.3); c.fill();
          // delineado gatinho + cílios
          c.strokeStyle = '#120808'; c.lineWidth = 1.1;
          c.beginPath(); c.moveTo(x - 2.7 * o, -39.6); c.quadraticCurveTo(x, -42.9, x + 2.7 * o, -40.4); c.lineTo(x + 3.9 * o, -41.6); c.stroke();
          c.lineWidth = 0.6; c.beginPath();
          c.moveTo(x + 2 * o, -41.7); c.lineTo(x + 3 * o, -43);
          c.moveTo(x + 0.8 * o, -42.4); c.lineTo(x + 1.4 * o, -43.8); c.stroke();
        } else {
          ell(c, x, -40, 1.9, 2.5); c.fill();
          c.fillStyle = '#fff'; circ(c, x + 0.7, -41, 0.7); c.fill();
        }
      }
    }
    // sobrancelhas
    c.strokeStyle = L.hair; c.lineWidth = 1.3;
    if (L.glasses && L.fem && expr !== 'angry' && !side) { // sobrancelhas arqueadas aparecendo acima dos óculos
      for (const x of eyes) { c.beginPath(); c.moveTo(x - 3 * Math.sign(x), -45.6); c.quadraticCurveTo(x + 0.5 * Math.sign(x), -48.2, x + 3.4 * Math.sign(x), -46.4); c.stroke(); }
    }
    if (!L.glasses || expr === 'angry') {
      for (const x of eyes) {
        c.beginPath();
        if (expr === 'angry') { c.moveTo(x - 2.5 * Math.sign(x || 1), -45.5); c.lineTo(x + 2.5 * Math.sign(x || 1), -43.5); }
        else if (expr === 'sad') { c.moveTo(x - 2.5 * Math.sign(x || 1), -43.5); c.lineTo(x + 2.5 * Math.sign(x || 1), -45.5); }
        else if (L.serious) { c.moveTo(x - 2.5, -44.3); c.lineTo(x + 2.5, -44.3); }
        else { c.moveTo(x - 2.3, -44.8); c.quadraticCurveTo(x, -46, x + 2.3, -44.8); }
        c.stroke();
      }
    }
    // boca
    const mx = fx;
    if (expr === 'happy' || expr === 'love') {
      c.fillStyle = '#6b1a24'; c.beginPath(); c.arc(mx, -35.5, 3.4, 0, PI); c.fill();
      c.fillStyle = '#fff'; c.fillRect(mx - 2.2, -35.5, 4.4, 1);
    } else if (expr === 'sad') {
      c.strokeStyle = '#5a1a20'; c.lineWidth = 1.4; c.beginPath(); c.arc(mx, -32.5, 2.8, PI * 1.15, PI * 1.85); c.stroke();
    } else if (expr === 'dizzy') {
      c.strokeStyle = '#5a1a20'; c.lineWidth = 1.2; c.beginPath();
      for (let i = -3; i <= 3; i++) c.lineTo(mx + i, -34.5 + Math.sin(i * 1.6 + t * 10) * 0.9); c.stroke();
    } else if (expr === 'angry') {
      c.fillStyle = '#5a1a20'; c.fillRect(mx - 3, -35, 6, 1.6);
    } else if (L.fem) { // lábios em forma de coração com brilho
      c.fillStyle = L.lips;
      c.beginPath(); c.moveTo(mx - 2.8, -35); c.quadraticCurveTo(mx - 1.3, -36.6, mx, -35.6);
      c.quadraticCurveTo(mx + 1.3, -36.6, mx + 2.8, -35); c.quadraticCurveTo(mx, -32.8, mx - 2.8, -35); c.fill();
      c.fillStyle = 'rgba(255,255,255,.45)'; ell(c, mx + 0.6, -34.3, 0.9, 0.35); c.fill();
    } else {
      c.fillStyle = L.lips || '#a0525a'; ell(c, mx, -35, 2.6, 1.25); c.fill();
    }
    // nariz
    const nx = fx + (side ? flip * 1.5 : 0);
    c.strokeStyle = shade(L.skin, -0.28); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(nx - 0.6, -37.8); c.quadraticCurveTo(nx + (side ? flip * 0.7 : 0.8), -37.2, nx + 0.4, -37); c.stroke();
    // blush suave
    if (L.fem && expr !== 'happy' && expr !== 'love' && expr !== 'sad') {
      c.fillStyle = 'rgba(255,110,140,.22)';
      for (const x of eyes) { ell(c, x + (side ? flip : (x < 0 ? -1.5 : 1.5)), -36.6, 2.2, 1.3); c.fill(); }
    }
    if (expr === 'happy' || expr === 'love') {
      c.fillStyle = 'rgba(255,90,120,.35)';
      for (const x of eyes) { circ(c, x + (x < 0 ? -2 : 2), -37, 2); c.fill(); }
    }
    if (expr === 'sad') { c.fillStyle = '#7fd1ff'; for (const x of eyes) { ell(c, x + 1, -36.5 + (t * 6 % 3), 1, 1.6); c.fill(); } }
    if (L.beard) { c.fillStyle = 'rgba(30,20,15,.35)'; c.beginPath(); c.arc(fx, -38, 9, 0.2, PI - 0.2); c.fill(); }
  }

  /** Óculos de sol gatinho com lente degradê e armação dourada (Naty). */
  function catGlasses(c, L, side, flip, expr) {
    const metal = L.metal || '#ffd166';
    const lensFill = () => {
      const g = c.createLinearGradient(0, -44, 0, -37.5);
      g.addColorStop(0, '#050305'); g.addColorStop(1, L.lens || '#3a1530');
      return g;
    };
    if (side) {
      c.save(); c.scale(flip, 1);
      c.beginPath(); c.moveTo(1, -43); c.quadraticCurveTo(5, -44, 8.6, -45);
      c.quadraticCurveTo(8.4, -40.5, 6.6, -38.8); c.quadraticCurveTo(3, -37.6, 1.2, -39.6); c.closePath();
      c.fillStyle = lensFill(); c.fill();
      c.strokeStyle = metal; c.lineWidth = 0.7; c.stroke();
      c.beginPath(); c.moveTo(1, -42.6); c.lineTo(-6, -41.6); c.stroke(); // haste
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(3, -42.2); c.lineTo(5.4, -42.8); c.stroke();
      c.restore();
      return;
    }
    for (const k of [-1, 1]) {
      c.save(); c.translate(k * 4.6, 0); c.scale(k, 1);
      // lente gatinho (ponta pra fora)
      c.beginPath(); c.moveTo(-3.4, -42.6); c.quadraticCurveTo(0.5, -44, 4.2, -43.4);
      c.lineTo(6.4, -45.2); c.quadraticCurveTo(5.8, -41, 4.2, -39);
      c.quadraticCurveTo(0, -36.8, -3.2, -39.2); c.quadraticCurveTo(-4, -41, -3.4, -42.6); c.closePath();
      c.fillStyle = lensFill(); c.fill();
      c.strokeStyle = metal; c.lineWidth = 0.75; c.stroke();
      // reflexo
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-1.8, -41.8); c.lineTo(0.8, -42.6); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.35)'; circ(c, 2.4, -39.6, 0.5); c.fill();
      c.fillStyle = metal; circ(c, 6.2, -44.9, 0.6); c.fill(); // brilhinho na ponta
      c.restore();
    }
    c.strokeStyle = metal; c.lineWidth = 0.8; // ponte
    c.beginPath(); c.moveTo(-1.3, -42.2); c.quadraticCurveTo(0, -43.2, 1.3, -42.2); c.stroke();
    if (expr === 'love') { heart(c, -4.6, -40.6, 2.1, '#ff4d8d'); heart(c, 4.6, -40.6, 2.1, '#ff4d8d'); }
  }

  function glasses(c, L, side, flip, expr) {
    c.fillStyle = '#060606';
    if (side) { rr(c, flip * 2 - (flip < 0 ? 8 : 0), -43.5, 8, 5, 2); c.fill(); }
    else {
      c.beginPath(); c.moveTo(-10.5, -43); c.quadraticCurveTo(0, -45.5, 10.5, -43);
      c.lineTo(9.5, -38.8); c.quadraticCurveTo(0, -37, -9.5, -38.8); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(-7, -42.5); c.lineTo(-3, -42.8); c.moveTo(4, -42.8); c.lineTo(6, -42.6); c.stroke();
      if (expr === 'love') { heart(c, -4.5, -41, 2.2, '#ff4d8d'); heart(c, 4.5, -41, 2.2, '#ff4d8d'); }
    }
  }

  /* ---------- cabelos ---------- */
  function curls(c, L, list, r) {
    c.fillStyle = L.hair;
    for (const p of list) { circ(c, p[0], p[1], r); c.fill(); }
    c.fillStyle = L.hairHi || shade(L.hair, 0.25);
    for (let i = 0; i < list.length; i += 3) { circ(c, list[i][0] - 1, list[i][1] - 1, r * 0.4); c.fill(); }
  }
  const CURLY_BACK = (() => {
    const a = [];
    for (let i = 0; i <= 12; i++) { const ang = PI * (0.95 + i * 0.092); a.push([Math.cos(ang) * 13.5, -42 + Math.sin(ang) * 13.5]); }
    for (let y = -36; y <= -16; y += 4.5) { a.push([-14 - (y % 2), y]); a.push([14 + (y % 2), y]); a.push([-10, y + 2]); a.push([10, y + 2]); }
    return a;
  })();
  const CURLY_FRONT = [[-8, -50], [-3, -52], [3, -52], [8, -50], [-11, -45], [11, -45], [-12, -39], [12, -39]];

  function hairBack(c, L, side, flip, back) {
    const st = L.hairStyle;
    c.fillStyle = L.hair;
    if (st === 'long') {
      rr(c, -13 - (side ? 2 * flip : 0), back ? -54 : -50, 26, back ? 40 : 36, 9); c.fill();
      c.strokeStyle = L.hairHi || shade(L.hair, 0.25); c.lineWidth = 1;
      for (let i = -8; i <= 8; i += 5) { c.beginPath(); c.moveTo(i, -48); c.quadraticCurveTo(i + 1.5, -30, i + 1, -16); c.stroke(); }
      c.fillStyle = L.hair; // pontas onduladas
      for (const k of [-9, -3, 3, 9]) { ell(c, k - (side ? 2 * flip : 0), -14, 3.4, 2.2); c.fill(); }
    } else if (st === 'curly') {
      // cabelo ondulado volumoso (ondas largas, menos cacho)
      c.beginPath(); c.arc(0, -43, 14, PI, 0);
      c.lineTo(15, -20); c.quadraticCurveTo(15, -14, 10, -15); c.lineTo(-10, -15); c.quadraticCurveTo(-15, -14, -15, -20);
      c.closePath(); c.fill();
      c.fillStyle = L.hair;
      for (const p of [[-14, -34], [14, -34], [-13.5, -24], [13.5, -24], [-9, -15], [9, -15]]) { ell(c, p[0], p[1], 3.6, 5); c.fill(); }
      c.strokeStyle = L.hairHi || shade(L.hair, 0.25); c.lineWidth = 1.1;
      for (const k of [-1, 1]) {
        c.beginPath(); c.moveTo(k * 11, -44);
        c.quadraticCurveTo(k * 15, -38, k * 12, -32); c.quadraticCurveTo(k * 9, -26, k * 13, -19); c.stroke();
      }
      if (back) {
        c.fillStyle = L.hair; circ(c, 0, -42, 12.5); c.fill();
        c.strokeStyle = L.hairHi || shade(L.hair, 0.25);
        for (const i of [-6, 0, 6]) { c.beginPath(); c.moveTo(i, -52); c.quadraticCurveTo(i + 3, -40, i - 1, -30); c.quadraticCurveTo(i - 3, -22, i + 1, -16); c.stroke(); }
      }
    } else if (st === 'afro') {
      circ(c, 0, -46, 15); c.fill();
    } else if (st === 'ponytail') {
      ell(c, 0, back ? -30 : -36, 5, 11); c.fill();
      if (back) { circ(c, 0, -42, 11.8); c.fill(); }
    } else if (back) {
      circ(c, 0, -42, 11.8); c.fill();
      if (st === 'bun') { circ(c, 0, -54, 5.5); c.fill(); }
      if (st === 'curlyShort') curls(c, L, [[-7, -48], [0, -51], [7, -48], [-10, -42], [10, -42]], 4.5);
    }
  }

  function hairFront(c, L, side, flip) {
    const st = L.hairStyle;
    c.fillStyle = L.hair;
    if (st === 'long') {
      if (side) { c.beginPath(); c.arc(flip, -42, 12.3, PI * 1.02, PI * 1.98); c.fill(); c.fillRect(-12 * flip - (flip > 0 ? 0 : -6) - 3, -44, 7, 20); return; }
      c.beginPath(); c.moveTo(-12.4, -26); c.lineTo(-12.4, -44);
      c.arc(0, -42, 12.4, PI * 1.08, PI * 1.92);
      c.lineTo(12.4, -26); c.lineTo(8.5, -27); c.quadraticCurveTo(8, -46, 0, -49.5);
      c.quadraticCurveTo(-8, -46, -8.5, -27); c.closePath(); c.fill();
      c.strokeStyle = L.hairHi || '#444'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-5, -51); c.quadraticCurveTo(-10, -46, -10.5, -30); c.stroke();
      c.beginPath(); c.moveTo(5, -51); c.quadraticCurveTo(10, -46, 10.5, -30); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.6; // brilho do cabelo
      c.beginPath(); c.arc(0, -42, 10.5, PI * 1.22, PI * 1.45); c.stroke();
    } else if (st === 'curly') {
      // franja com ondas suaves caindo dos lados
      const ox = side ? -flip * 2 : 0;
      c.beginPath(); c.moveTo(ox - 12.5, -36); c.lineTo(ox - 12.5, -44);
      c.arc(ox, -43, 12.8, PI * 1.05, PI * 1.95);
      c.lineTo(ox + 12.5, -36); c.quadraticCurveTo(ox + 9, -40, ox + 8, -45);
      c.quadraticCurveTo(ox + 3, -48, ox - 1, -47); c.quadraticCurveTo(ox - 7, -46, ox - 9, -41);
      c.quadraticCurveTo(ox - 10.5, -38, ox - 12.5, -36); c.closePath(); c.fill();
      c.strokeStyle = L.hairHi || shade(L.hair, 0.25); c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(ox - 3, -54); c.quadraticCurveTo(ox - 9, -50, ox - 10, -42); c.stroke();
      c.beginPath(); c.moveTo(ox + 4, -54); c.quadraticCurveTo(ox + 9, -51, ox + 10.5, -44); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(ox, -43, 11, PI * 1.25, PI * 1.45); c.stroke();
    } else if (st === 'afro') {
      c.beginPath(); c.arc(0, -44, 12, PI, 0); c.fill();
    } else if (st === 'curlyShort') {
      curls(c, L, [[-7, -49], [0, -52], [7, -49], [-10, -44], [10, -44], [-3, -50], [4, -50]], 4.2);
    } else if (st === 'buzz' || st === 'fade') {
      c.globalAlpha *= st === 'buzz' ? 0.75 : 1;
      c.beginPath(); c.arc(0, -42, 11.6, PI * 1.05, PI * 1.95); c.fill();
      if (st === 'fade') { c.beginPath(); c.arc(0, -46, 9, PI, 0); c.fill(); }
      c.globalAlpha = 1;
    } else if (st !== 'cap') {
      c.beginPath(); c.arc(0, -42.5, 12, PI * 1.0, PI * 2); c.fill();
      c.beginPath(); c.moveTo(-12, -43); c.quadraticCurveTo(-4, -47, 6, -45); c.quadraticCurveTo(10, -44, 12, -41); c.lineTo(12, -44); c.fill();
      if (st === 'bun') { circ(c, 0, -54, 5.5); c.fill(); }
    }
  }

  function capHat(c, L, side, flip, dir) {
    c.fillStyle = L.capColor || '#e63946';
    c.beginPath(); c.arc(0, -44, 12, PI, 0); c.fill();
    c.fillStyle = shade(L.capColor || '#e63946', -0.3);
    if (dir === 'down') { ell(c, 0, -44, 12, 3); c.fill(); }
    else if (side) { rr(c, flip > 0 ? 6 : -16, -46, 10, 3, 1.5); c.fill(); }
  }

  /* =========================================================
     OBJETOS
     ========================================================= */
  function heart(c, x, y, s, color) {
    c.save(); c.translate(x, y); c.fillStyle = color;
    c.beginPath(); c.moveTo(0, s * 0.9);
    c.bezierCurveTo(-s * 1.6, -s * 0.2, -s * 0.8, -s * 1.4, 0, -s * 0.5);
    c.bezierCurveTo(s * 0.8, -s * 1.4, s * 1.6, -s * 0.2, 0, s * 0.9);
    c.fill(); c.restore();
  }
  CD.drawHeart = heart;

  function star(c, x, y, r1, r2, n, rot) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r2 : r1, a = rot + (i * PI) / n;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
  }
  CD.drawStar = star;

  /** Bebidas fictícias colecionáveis. d = {glass, color, name} */
  CD.DRINKS = [
    { name: 'Neon Azul', glass: 'taca', color: '#2ec5ff' },
    { name: 'Caipi Roxa', glass: 'copo', color: '#a24bff' },
    { name: 'Lenda Dourada', glass: 'long', color: '#ffc233' },
    { name: 'Pink Diem', glass: 'taca', color: '#ff4fa3' },
    { name: 'Sunset da Pista', glass: 'long', color: '#ff7a2e' },
    { name: 'Verde Carpe', glass: 'copo', color: '#3ee07a' },
    { name: 'Garrafa Lendária', glass: 'garrafa', color: '#2fbf71' },
    { name: 'Rubi da Noite', glass: 'shot', color: '#ff2a4d' },
  ];

  CD.drawDrink = function (c, x, y, d, t, scale) {
    c.save(); c.translate(x, y); if (scale) c.scale(scale, scale);
    const g = c.createRadialGradient(0, -8, 1, 0, -8, 20);
    g.addColorStop(0, d.color + 'aa'); g.addColorStop(1, d.color + '00');
    c.fillStyle = g; circ(c, 0, -8, 20); c.fill();
    c.fillStyle = 'rgba(0,0,0,.35)'; ell(c, 0, 0, 8, 2.5); c.fill();
    const glassC = 'rgba(230,240,255,.55)';
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.85)';
    switch (d.glass) {
      case 'taca':
        c.fillStyle = d.color; c.beginPath(); c.moveTo(-8, -20); c.lineTo(8, -20); c.lineTo(0, -11); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(-9, -22); c.lineTo(9, -22); c.lineTo(0, -11); c.closePath(); c.stroke();
        c.beginPath(); c.moveTo(0, -11); c.lineTo(0, -1); c.moveTo(-5, -1); c.lineTo(5, -1); c.stroke();
        c.fillStyle = '#9be15d'; circ(c, 3, -19, 2); c.fill();
        break;
      case 'long':
        c.fillStyle = glassC; rr(c, -5, -24, 10, 23, 2); c.fill();
        c.fillStyle = d.color; rr(c, -4.5, -19, 9, 18, 2); c.fill(); c.stroke();
        c.strokeStyle = '#ff3d7f'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(1, -16); c.lineTo(5, -29); c.stroke();
        c.fillStyle = '#c6f36b'; c.beginPath(); c.arc(-5, -22, 4, PI * 0.5, PI * 1.5); c.fill();
        break;
      case 'copo':
        c.fillStyle = glassC; c.beginPath(); c.moveTo(-7, -16); c.lineTo(7, -16); c.lineTo(5.5, -1); c.lineTo(-5.5, -1); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = d.color; c.beginPath(); c.moveTo(-6.4, -12); c.lineTo(6.4, -12); c.lineTo(5.3, -2); c.lineTo(-5.3, -2); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-3, -11, 3, 3); c.fillRect(1, -8, 3, 3);
        break;
      case 'shot':
        c.fillStyle = glassC; rr(c, -4, -11, 8, 10, 1.5); c.fill(); c.stroke();
        c.fillStyle = d.color; rr(c, -3.4, -8, 6.8, 6.5, 1); c.fill();
        break;
      default: // garrafa
        c.fillStyle = d.color; rr(c, -5, -20, 10, 19, 3); c.fill(); rr(c, -2, -28, 4, 9, 1); c.fill();
        c.fillStyle = '#ffd166'; c.fillRect(-4, -14, 8, 6);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-3.5, -19, 1.5, 15);
    }
    // brilho
    const tw = (Math.sin(t * 5 + x) + 1) / 2;
    c.fillStyle = 'rgba(255,255,255,' + (0.4 + tw * 0.6) + ')';
    star(c, 7, -22, 3 * tw + 1, 1, 4, t); c.fill();
    c.restore();
  };

  /** Copo coberto por guardanapo (item ainda não revelado). */
  CD.drawCovered = function (c, x, y, t, hl, flag) {
    c.save(); c.translate(x, y);
    const p = hl ? Math.sin(t * 8) * 0.5 + 0.5 : 0;
    if (hl) { c.strokeStyle = 'rgba(255,215,64,' + (0.5 + p * 0.5) + ')'; c.lineWidth = 2.5; ell(c, 0, -2, 16 + p * 3, 6 + p); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, 0, 0, 11, 3.5); c.fill();
    const g = c.createLinearGradient(-10, -20, 10, 0);
    g.addColorStop(0, '#f3ecff'); g.addColorStop(1, '#b7a7d6');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(-11, -1); c.quadraticCurveTo(-12, -21, 0, -22); c.quadraticCurveTo(12, -21, 11, -1);
    c.quadraticCurveTo(5, 1, 0, -1); c.quadraticCurveTo(-5, 1, -11, -1); c.fill();
    c.strokeStyle = 'rgba(90,60,140,.5)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-4, -20); c.lineTo(-6, -2); c.moveTo(4, -20); c.lineTo(5, -2); c.stroke();
    c.fillStyle = '#7b2cbf'; c.font = 'bold 12px Fredoka, sans-serif'; c.textAlign = 'center';
    c.fillText('?', 0, -7 - Math.sin(t * 3 + x) * 1.5);
    if (flag) {
      c.strokeStyle = '#ddd'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(8, -2); c.lineTo(8, -30); c.stroke();
      c.fillStyle = '#ff2a4d'; c.beginPath(); c.moveTo(8, -30); c.lineTo(20, -26 + Math.sin(t * 6)); c.lineTo(8, -21); c.fill();
    }
    c.restore();
  };

  /** Armadilha: copo com a "balinha misteriosa" DENTRO (objeto de fantasia).
      A bebida borbulha, a balinha listrada afunda girando, o copo racha. */
  CD.drawTrap = function (c, x, y, t, scale) {
    c.save(); c.translate(x, y); if (scale) c.scale(scale, scale);
    const pulse = Math.sin(t * 6) * 0.5 + 0.5;
    // aura de perigo
    const g = c.createRadialGradient(0, -16, 2, 0, -16, 36);
    g.addColorStop(0, 'rgba(255,40,140,' + (0.55 + pulse * 0.3) + ')'); g.addColorStop(1, 'rgba(255,40,140,0)');
    c.fillStyle = g; circ(c, 0, -16, 36); c.fill();
    c.fillStyle = 'rgba(0,0,0,.45)'; ell(c, 0, 0, 12, 3.5); c.fill();

    const cup = () => { c.beginPath(); c.moveTo(-10, -30); c.lineTo(10, -30); c.lineTo(7.5, -1); c.quadraticCurveTo(0, 1, -7.5, -1); c.closePath(); };
    cup(); c.fillStyle = 'rgba(220,235,255,.22)'; c.fill();
    // líquido + bolhas + balinha (recortados dentro do copo)
    c.save(); cup(); c.clip();
    const lq = c.createLinearGradient(0, -24, 0, 0);
    lq.addColorStop(0, '#c03bd6'); lq.addColorStop(1, '#3a0a4a');
    const wave = Math.sin(t * 4) * 1.2;
    c.fillStyle = lq; c.beginPath(); c.moveTo(-12, -22 + wave); c.quadraticCurveTo(0, -25 - wave, 12, -22 + wave); c.lineTo(12, 2); c.lineTo(-12, 2); c.fill();
    for (let i = 0; i < 9; i++) {
      const ph = (t * 0.9 + i * 0.37) % 1, bx = Math.sin(i * 7.3 + t * 2) * 5;
      c.fillStyle = 'rgba(255,200,255,' + (0.8 - ph * 0.6) + ')';
      circ(c, bx, -3 - ph * 19, 0.7 + (i % 3) * 0.35); c.fill();
    }
    c.save(); c.translate(Math.sin(t * 1.7) * 1.5, -11 + Math.sin(t * 2.2) * 2.5); c.rotate(t * 2.5);
    const bg = c.createRadialGradient(-1.5, -1.5, 0.5, 0, 0, 5.5);
    bg.addColorStop(0, '#fff'); bg.addColorStop(0.35, '#ff6ad5'); bg.addColorStop(1, '#b0127a');
    c.fillStyle = bg; circ(c, 0, 0, 5.2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.1;
    for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(0, 0, 3.6, k * 2.09, k * 2.09 + 1.1); c.stroke(); }
    c.restore();
    c.restore();
    // vidro: contorno, borda, reflexo e rachadura
    cup(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.95)'; ell(c, 0, -30, 10, 1.8); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-7.5, -27, 1.6, 22);
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(6, -28); c.lineTo(3.5, -22); c.lineTo(6, -18); c.lineTo(3, -12); c.stroke();
    // espuma transbordando
    c.fillStyle = '#f7c8ff';
    for (let i = -2; i <= 2; i++) { circ(c, i * 4, -30 - Math.abs(Math.sin(t * 5 + i)) * 2, 2.6); c.fill(); }
    c.strokeStyle = '#e88cff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(8, -30); c.quadraticCurveTo(11.5, -24, 10, -17 + Math.sin(t * 3) * 2); c.stroke();
    // papel da bala largado do lado
    c.save(); c.translate(-15, -2); c.rotate(-0.3);
    c.fillStyle = '#ffe14d'; rr(c, -3, -1.6, 6, 3.2, 1); c.fill();
    c.fillStyle = '#ff3fb4';
    c.beginPath(); c.moveTo(-3, 0); c.lineTo(-6, -2.2); c.lineTo(-6, 2.2); c.fill();
    c.beginPath(); c.moveTo(3, 0); c.lineTo(6, -2.2); c.lineTo(6, 2.2); c.fill();
    c.restore();
    // aviso piscando
    c.globalAlpha = 0.6 + pulse * 0.4;
    c.fillStyle = '#ff2a4d'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -52); c.lineTo(7, -40); c.lineTo(-7, -40); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 10px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('!', 0, -44);
    c.restore();
  };

  /** Balão de fala com quebra de linha automática. */
  CD.drawBubble = function (c, x, y, text, opt) {
    opt = opt || {};
    c.save();
    c.font = (opt.bold ? 'bold ' : '') + (opt.size || 11) + 'px Fredoka, sans-serif';
    const maxW = opt.maxW || 150, words = String(text).split(' '), lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (c.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    lines.push(line);
    const lh = (opt.size || 11) + 3;
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 14, h = lines.length * lh + 8;
    const bx = x - w / 2, by = y - h - 8;
    c.globalAlpha = opt.alpha === undefined ? 1 : opt.alpha;
    c.fillStyle = opt.bg || '#fff'; c.strokeStyle = opt.border || '#2b1140'; c.lineWidth = 2;
    rr(c, bx, by, w, h, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - 5, by + h - 1); c.lineTo(x, y - 1); c.lineTo(x + 5, by + h - 1); c.fill();
    c.beginPath(); c.moveTo(x - 5, by + h); c.lineTo(x, y); c.lineTo(x + 5, by + h); c.stroke();
    c.fillStyle = opt.bg || '#fff'; c.fillRect(x - 4, by + h - 3, 8, 3);
    c.fillStyle = opt.color || '#2b1140'; c.textAlign = 'center'; c.textBaseline = 'top';
    lines.forEach((l, i) => c.fillText(l, x, by + 5 + i * lh));
    c.restore();
  };

  /** Ícone de "aperte E" acima de algo interativo. */
  CD.drawKeyHint = function (c, x, y, t, label) {
    c.save();
    const b = Math.sin(t * 6) * 2;
    c.fillStyle = '#ffd23f'; c.strokeStyle = '#2b1140'; c.lineWidth = 2;
    rr(c, x - 9, y - 18 + b, 18, 16, 4); c.fill(); c.stroke();
    c.fillStyle = '#2b1140'; c.font = 'bold 11px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(label || 'E', x, y - 10 + b);
    c.restore();
  };
})();
