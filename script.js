/* =========================================================
   AS 2 LENDAS DO CARPE DIEM — núcleo do jogo
   Estados, entrada (teclado + toque), câmera, loop,
   partículas, HUD e todas as telas.
   ========================================================= */
(function () {
  'use strict';
  const CD = window.CD, A = CD.Audio, World = CD.World;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const MISSION_ORDER = ['bebidas', 'solteiro'];
  // celular/tablet (Android, iPhone, iPad — inclusive iPad que finge ser Mac)
  let isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('is-touch', isTouch);
  // se tocar na tela, liga os controles de toque mesmo que a detecção tenha falhado
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !isTouch) {
      isTouch = true; document.body.classList.add('is-touch');
      if (G.state === 'playing' || G.state === 'paused') $('touch').classList.remove('hidden');
    }
  }, true);

  /* ---------- tamanho da tela / zoom (qualquer celular, em pé ou deitado) ---------- */
  let dpr = 1, zoom = 1, viewW = 800, viewH = 600;
  function screenSize() {
    const vv = window.visualViewport;
    return { w: Math.round(vv ? vv.width : innerWidth), h: Math.round(vv ? vv.height : innerHeight) };
  }
  function resize() {
    const { w, h } = screenSize();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    document.documentElement.style.setProperty('--app-h', h + 'px');
    // celular em pé: mostra um pouco mais do mapa; celular deitado: personagens maiores
    const minZ = w < h ? 0.55 : 0.6;
    zoom = Math.max(minZ, Math.min(1.6, Math.min(h / 560, w / 760)));
    // nunca mostra mais do que o mapa (evita faixas vazias em celulares bem altos)
    zoom = Math.max(zoom, h / (World.H || 1200), w / (World.W || 1800));
    viewW = w / zoom; viewH = h / zoom;
  }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 250));
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  resize();

  // bloqueia zoom de pinça / toque duplo / menu de segurar (iOS e Android)
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 320 && !e.target.closest('.screen')) e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- progresso salvo ---------- */
  const SAVE_KEY = 'cd2lendas_v1';
  let progress = {};
  try { progress = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { progress = {}; }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (e) { /* modo privado */ } };
  const allDone = () => MISSION_ORDER.every((id) => progress[id] && progress[id].done);

  /* =========================================================
     OBJETO DO JOGO (API usada pelas missões)
     ========================================================= */
  const G = {
    state: 'menu', mission: null, missionId: null, player: null, npcs: [], t: 0,
    cam: { x: 600, y: 500 }, shakeAmt: 0, particles: [], timers: [], audio: A, zone: null,

    resetPlayer() {
      Object.assign(G.player, { x: World.SPAWN.x, y: World.SPAWN.y, dir: 'up', expr: 'normal', jump: 0, rot: 0, armsUp: false, moving: false });
      snapCamera();
    },
    makeAmbient(count, dancers, gender) {
      const list = [];
      for (let i = 0; i < count; i++) {
        const p = World.randomPoint();
        list.push(new World.NPC(CD.randomLook(gender || (Math.random() < 0.5 ? 'm' : 'f')), p.x, p.y));
      }
      for (let i = 0; i < (dancers || 0); i++) {
        const p = World.randomPoint(World.DANCE);
        const n = new World.NPC(CD.randomLook(gender || (Math.random() < 0.5 ? 'm' : 'f')), p.x, p.y, { mode: 'dance' });
        list.push(n);
      }
      return list;
    },
    later(fn, secs) { G.timers.push({ fn, t: secs }); },
    toast, banner, openDialog, closeDialog,
    shake(a) { G.shakeAmt = Math.max(G.shakeAmt, a); },
    flash(color) {
      const f = $('flash'); f.style.transition = 'none'; f.style.background = color; f.style.opacity = '1';
      requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = '0'; });
    },
    burst(x, y, o) {
      for (let i = 0; i < (o.n || 12); i++) {
        const a = Math.random() * Math.PI * 2, s = (o.speed || 120) * (0.4 + Math.random() * 0.6);
        G.particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.type === 'heart' ? 40 : 80),
          life: 0.9 + Math.random() * 0.6, max: 1.5, type: o.type || 'spark',
          color: o.colors[i % o.colors.length], size: 3 + Math.random() * 4, rot: Math.random() * 6,
        });
      }
    },
    floatText(x, y, text, color) { G.particles.push({ x, y, vx: 0, vy: -38, life: 1.6, max: 1.6, type: 'text', text, color }); },
    finish(win, stats) {
      if (G.state !== 'playing') return;
      G.state = 'ended';
      const id = G.missionId, rec = progress[id] || { done: false, best: 0 };
      if (win) { rec.done = true; rec.best = Math.max(rec.best || 0, stats.score); progress[id] = rec; save(); }
      setTimeout(() => showResult(win, stats), 350);
    },
  };

  function newPlayer(charId) {
    return { x: World.SPAWN.x, y: World.SPAWN.y, dir: 'up', walk: 0, moving: false, look: CD.LOOKS[charId], expr: 'normal', jump: 0, rot: 0, armsUp: false };
  }

  /* =========================================================
     ENTRADA
     ========================================================= */
  const keys = {};
  const joy = { x: 0, y: 0, id: null };
  addEventListener('keydown', (e) => {
    A.init(); A.startMusic();
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === 'm') toggleMute();
    if (G.state === 'playing') {
      if (k === 'e' || k === ' ' || k === 'enter') action();
      else if (k === 'q') alt();
      else if (k === 'p' || (k === 'escape' && !(G.mission && G.mission.dialog))) pause(true);
      else if (k === 'escape') alt();
    } else if (G.state === 'paused' && (k === 'p' || k === 'escape')) pause(false);
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  function action() { if (G.mission) G.mission.interact(); }
  function alt() { if (G.mission) G.mission.alt(); }

  // joystick virtual
  const joyEl = $('joy'), knob = $('joyKnob');
  function joyMove(e) {
    const r = joyEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy), max = r.width / 2 - 10;
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    joy.x = dx / max; joy.y = dy / max;
    if (Math.hypot(joy.x, joy.y) < 0.2) joy.x = joy.y = 0;
  }
  joyEl.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyMove(e); });
  joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) joyMove(e); });
  const joyEnd = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
  $('btnA').addEventListener('pointerdown', (e) => { e.preventDefault(); A.init(); if (G.state === 'playing') action(); });
  $('btnB').addEventListener('pointerdown', (e) => { e.preventDefault(); if (G.state === 'playing') alt(); });

  /* =========================================================
     TELAS
     ========================================================= */
  const SCREENS = ['scr-menu', 'scr-howto', 'scr-credits', 'scr-select', 'scr-intro', 'scr-pause', 'scr-win', 'scr-lose', 'scr-final'];
  function showScreen(id) {
    SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id));
    if (id === 'scr-menu') refreshMenu();
    if (id === 'scr-select') refreshSelect();
    if (id === 'scr-final') refreshFinal();
  }
  function setPlayingUI(on) {
    $('hud').classList.toggle('hidden', !on);
    $('touch').classList.toggle('hidden', !(on && isTouch));
    if (!on) { $('zoneTag').classList.add('hidden'); $('toast').classList.add('hidden'); closeDialog(); }
  }

  function goTo(where) {
    A.play('click');
    if (where === 'menu' || where === 'select') {
      if (G.state !== 'menu') { G.state = 'menu'; G.mission = null; setPlayingUI(false); G.npcs = attractCrowd(); G.particles = []; }
    }
    showScreen('scr-' + where);
  }
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => goTo(b.dataset.go)));
  document.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { A.init(); A.startMusic(); showIntro(b.dataset.pick); }));
  document.addEventListener('click', (e) => { if (e.target.closest('button')) e.target.closest('button').blur(); });

  function refreshMenu() {
    const n = MISSION_ORDER.filter((id) => progress[id] && progress[id].done).length;
    $('menuProgress').textContent = n ? '🏆 Missões concluídas: ' + n + '/2' + (n === 2 ? ' — final liberado!' : '') : 'Uma noite. Duas amigas. Missões lendárias.';
  }
  function refreshSelect() {
    document.querySelectorAll('[data-status]').forEach((el) => {
      const r = progress[el.dataset.status];
      el.textContent = r && r.done ? '✔ Concluída • Recorde: ' + r.best + ' pts' : '';
    });
    $('btnFinal').classList.toggle('hidden', !allDone());
  }
  function refreshFinal() {
    $('finalScore1').textContent = progress.bebidas ? 'Recorde: ' + progress.bebidas.best + ' pts' : '';
    $('finalScore2').textContent = progress.solteiro ? 'Recorde: ' + progress.solteiro.best + ' pts' : '';
    A.play('win');
  }

  /* ---------- apresentação da missão ---------- */
  const STORIES = {
    bebidas: '<p>A Lauricia entrou no Carpe Diem com uma missão sagrada: montar a <b>coleção lendária de bebidas</b> da casa.</p>' +
      '<p>Só que alguém escondeu copos com a <b>balinha misteriosa</b> (um item de fantasia!) no meio delas — e está tudo coberto por guardanapos.</p>' +
      '<ul><li>Chegue perto de um copo e aperte <kbd>E</kbd> para revelar.</li>' +
      '<li>O <b>número</b> de cada bebida = quantas balinhas há dentro do círculo pontilhado dela.</li>' +
      '<li><kbd>Q</kbd> / 🚩 marca um copo suspeito.</li><li>3 níveis • tempo limitado • uma balinha = GAME OVER.</li></ul>',
    solteiro: '<p>A Naty jura que tem um <b>radar infalível</b> pra solteiros. Spoiler: ela <b>sempre</b> escolhe o comprometido.</p>' +
      '<p>Hoje você controla a Naty e vai quebrar essa maldição!</p>' +
      '<ul><li>Chegue perto de um menino e aperte <kbd>E</kbd> para puxar assunto.</li>' +
      '<li>Leia a pista: <b>💘 Chegar junto</b> (E) se for solteiro, <b>🙅 Próximo</b> (Q) se não.</li>' +
      '<li>O 📡 radar da Naty pisca em alguns caras… não confie muito nele.</li>' +
      '<li>Ache 5 solteiros em 2:30 • 3 foras = derrota.</li></ul>',
  };
  let introId = 'bebidas';
  function showIntro(id) {
    introId = id;
    const m = CD.Missions[id];
    $('introWho').textContent = m.charName + ' — ' + m.nick;
    $('introWho').className = 'card-nick ' + (id === 'bebidas' ? 'pink' : 'cyan');
    $('introTitle').textContent = m.title;
    $('introStory').innerHTML = STORIES[id];
    showScreen('scr-intro');
  }
  $('btnStart').addEventListener('click', () => { goFullscreen(); startMission(introId); });

  // tela cheia no celular (Android; no iPhone o navegador não deixa, aí ignora)
  function goFullscreen() {
    if (!isTouch || document.fullscreenElement || document.webkitFullscreenElement) return;
    const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    try { const p = req.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* sem suporte */ }
    setTimeout(resize, 300);
  }

  // trocou de app / bloqueou a tela: pausa o jogo sozinho
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (G.state === 'playing') pause(true); for (const k in keys) keys[k] = false; }
    else A.init();
  });

  /* ---------- iniciar / pausar ---------- */
  function startMission(id) {
    A.init(); A.startMusic();
    const m = CD.Missions[id];
    G.missionId = id; G.mission = m; G.particles = []; G.timers = []; G.zone = null;
    G.player = newPlayer(m.char);
    closeDialog();
    showScreen(null); setPlayingUI(true);
    G.state = 'playing';
    m.start(G);
    $('hudName').textContent = m.charName;
    $('hudMission').textContent = m.title;
    drawFace($('hudFace'), CD.LOOKS[m.char], 1.5, 'normal');
  }
  function pause(on) {
    if (on && G.state === 'playing') { G.state = 'paused'; showScreen('scr-pause'); }
    else if (!on && G.state === 'paused') { G.state = 'playing'; showScreen(null); }
  }
  $('btnPause').addEventListener('click', () => pause(true));
  $('btnResume').addEventListener('click', () => pause(false));
  $('btnRestart').addEventListener('click', () => startMission(G.missionId));
  $('btnRetry').addEventListener('click', () => startMission(G.missionId));
  $('btnWinAgain').addEventListener('click', () => startMission(G.missionId));
  $('btnNext').addEventListener('click', () => {
    const next = MISSION_ORDER.find((id) => !(progress[id] && progress[id].done));
    if (next) showIntro(next); else { G.state = 'menu'; G.mission = null; setPlayingUI(false); G.npcs = attractCrowd(); showScreen('scr-final'); }
  });
  $('btnResetAll').addEventListener('click', () => {
    if (!confirm('Zerar todo o progresso das lendas?')) return;
    progress = {}; save(); goTo('menu');
  });

  /* ---------- resultado ---------- */
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function showResult(win, st) {
    const m = G.mission;
    setPlayingUI(false);
    if (win) {
      $('winTitle').textContent = m.winTitle;
      $('winScore').textContent = st.score; $('winTime').textContent = fmt(st.time);
      $('winMsg').textContent = st.msg; $('winExtra').textContent = st.extra || '';
      const next = MISSION_ORDER.find((id) => !(progress[id] && progress[id].done));
      $('btnNext').textContent = next ? 'PRÓXIMA MISSÃO ▶' : '⭐ VER O FINAL';
      A.play('win'); showScreen('scr-win');
    } else {
      $('loseTitle').textContent = m.loseTitle;
      $('loseScore').textContent = st.score; $('loseTime').textContent = fmt(st.time);
      $('loseMsg').textContent = st.msg; $('loseExtra').textContent = st.extra || '';
      showScreen('scr-lose');
    }
  }

  /* ---------- som ---------- */
  function toggleMute() {
    A.init();
    const m = A.toggleMute();
    $('btnMuteHud').textContent = m ? '🔇' : '🔊';
    $('btnMuteMenu').textContent = m ? '🔇 Som desligado' : '🔊 Som ligado';
  }
  $('btnMuteHud').addEventListener('click', toggleMute);
  $('btnMuteMenu').addEventListener('click', toggleMute);
  addEventListener('pointerdown', () => { A.init(); A.startMusic(); }, { once: true });
  addEventListener('touchend', () => A.init(), { once: true }); // iPhones antigos só liberam som no touchend

  /* ---------- toast / banner / diálogo ---------- */
  let toastTimer = null;
  function toast(text, kind) {
    const t = $('toast');
    t.className = ''; void t.offsetWidth; t.className = kind || '';
    t.textContent = text;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), kind === 'bad' ? 2600 : 2000);
  }
  let bannerTimer = null;
  function banner(title, sub) {
    const b = $('banner');
    $('bannerTitle').textContent = title; $('bannerSub').textContent = sub || '';
    b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.add('hidden'), 2500);
    A.play('level');
  }
  let dlg = null, typeTimer = null;
  function openDialog(o) {
    dlg = o;
    $('dialog').classList.remove('hidden');
    $('dlgName').textContent = o.name;
    $('dlgThought').textContent = o.thought || '';
    drawFace($('dlgFace'), o.look, 2.2, 'normal');
    const el = $('dlgText'); el.textContent = '';
    let i = 0; clearInterval(typeTimer);
    typeTimer = setInterval(() => {
      el.textContent = '"' + o.text.slice(0, ++i) + (i >= o.text.length ? '"' : '');
      if (i % 2) A.play('talk');
      if (i >= o.text.length) clearInterval(typeTimer);
    }, 28);
  }
  function closeDialog() { dlg = null; clearInterval(typeTimer); $('dialog').classList.add('hidden'); }
  $('dlgYes').addEventListener('click', () => { if (dlg) dlg.onYes(); });
  $('dlgNo').addEventListener('click', () => { if (dlg) dlg.onNo(); });

  /** Retrato (rosto) de um personagem num canvas pequeno. */
  function drawFace(cv, look, s, expr) {
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    CD.drawPerson(c, { x: cv.width / 2, y: cv.height / 2 + 41 * s + 4 * s, look, dir: 'down', scale: s, expr, t: 0.5 });
  }

  /* =========================================================
     ATUALIZAÇÃO
     ========================================================= */
  function attractCrowd() { return G.makeAmbient(14, 8); }
  G.npcs = attractCrowd();

  function snapCamera() {
    const p = G.player; if (!p) return;
    G.cam.x = clampCam(p.x - viewW / 2, World.W, viewW);
    G.cam.y = clampCam(p.y - 30 - viewH / 2, World.H, viewH);
  }
  function clampCam(v, size, view) { return view >= size ? (size - view) / 2 : Math.max(0, Math.min(size - view, v)); }

  function updatePlay(dt) {
    const p = G.player, m = G.mission;
    // temporizadores internos
    for (const tm of G.timers) { tm.t -= dt; if (tm.t <= 0 && !tm.done) { tm.done = true; tm.fn(); } }
    G.timers = G.timers.filter((tm) => !tm.done);

    if (m.tick) m.tick(dt);
    m.update(dt);
    if (G.state !== 'playing') return;

    // movimento do jogador
    let mx = 0, my = 0;
    const canMove = m.state === 'play' && !m.dialog;
    if (canMove) {
      if (keys.a || keys.arrowleft) mx -= 1;
      if (keys.d || keys.arrowright) mx += 1;
      if (keys.w || keys.arrowup) my -= 1;
      if (keys.s || keys.arrowdown) my += 1;
      if (joy.x || joy.y) { mx = joy.x; my = joy.y; }
    }
    const len = Math.hypot(mx, my);
    if (len > 0.1) {
      const sp = 170 * Math.min(1, len) * dt;
      World.move(p, (mx / len) * sp, (my / len) * sp);
      p.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up');
      p.walk += dt * 11; p.moving = true;
    } else p.moving = false;

    // NPCs + empurrão (ninguém atravessa ninguém)
    for (const n of G.npcs) {
      n.update(dt, G.t);
      const dx = p.x - n.x, dy = p.y - n.y, d = Math.hypot(dx, dy);
      if (d < 17 && d > 0.01) World.move(p, (dx / d) * (17 - d) * 0.5, (dy / d) * (17 - d) * 0.5);
    }

    updateCamera(dt);
    updateHud();
    const z = World.zoneAt(p.x, p.y);
    if (z && z !== G.zone) {
      G.zone = z; const tag = $('zoneTag');
      tag.textContent = '📍 ' + z.name; tag.classList.add('hidden'); void tag.offsetWidth; tag.classList.remove('hidden');
      clearTimeout(G.zoneTimer); G.zoneTimer = setTimeout(() => tag.classList.add('hidden'), 2500);
    }
  }

  function updateCamera(dt) {
    const p = G.player;
    const tx = clampCam(p.x - viewW / 2, World.W, viewW), ty = clampCam(p.y - 30 - viewH / 2, World.H, viewH);
    const k = 1 - Math.pow(0.0015, dt);
    G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
  }

  function updateHud() {
    const h = G.mission.hud();
    $('hudObjective').textContent = h.objective;
    $('hudScore').textContent = h.score;
    const tEl = $('hudTime'); tEl.textContent = fmt(h.time); tEl.classList.toggle('warn', h.time <= 10);
  }

  function updateParticles(dt) {
    for (const q of G.particles) {
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.type === 'spark' || q.type === 'star') q.vy += 380 * dt;
      if (q.type === 'heart') { q.vy -= 20 * dt; q.vx *= 0.97; }
      q.rot += dt * 5;
    }
    G.particles = G.particles.filter((q) => q.life > 0);
  }

  function updateAttract(dt) {
    for (const n of G.npcs) n.update(dt, G.t);
    const t = G.t * 0.06;
    G.cam.x = clampCam((World.W - viewW) / 2 + Math.sin(t) * (World.W - viewW) / 2, World.W, viewW);
    G.cam.y = clampCam((World.H - viewH) / 2 + Math.cos(t * 1.3) * (World.H - viewH) / 2, World.H, viewH);
  }

  /* =========================================================
     DESENHO
     ========================================================= */
  function render() {
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
    ctx.fillStyle = '#05000c'; ctx.fillRect(0, 0, viewW, viewH);
    let sx = 0, sy = 0;
    if (G.shakeAmt > 0.2) { sx = (Math.random() - 0.5) * G.shakeAmt; sy = (Math.random() - 0.5) * G.shakeAmt; }
    const cx = G.cam.x, cy = G.cam.y, view = { x: cx, y: cy, w: viewW, h: viewH };
    ctx.save();
    ctx.translate(Math.round(-cx + sx), Math.round(-cy + sy));

    // cenário estático (só o pedaço visível)
    const sc = World.staticCanvas;
    const x0 = Math.max(0, Math.floor(cx)), y0 = Math.max(0, Math.floor(cy));
    const w0 = Math.min(World.W - x0, Math.ceil(viewW) + 2), h0 = Math.min(World.H - y0, Math.ceil(viewH) + 2);
    if (w0 > 0 && h0 > 0) ctx.drawImage(sc, x0, y0, w0, h0, x0, y0, w0, h0);
    World.drawDynamic(ctx, G.t, view);

    const playing = G.mission && (G.state === 'playing' || G.state === 'paused' || G.state === 'ended');
    if (playing) G.mission.drawGround(ctx, G.t);

    // personagens ordenados por profundidade (y)
    const ents = G.npcs.slice();
    if (playing) ents.push({ isPlayer: true, y: G.player.y });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) {
      if (e.isPlayer) {
        const p = G.player;
        // anel de destaque sob a jogadora
        ctx.strokeStyle = 'rgba(255,210,63,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 15, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
        CD.drawPerson(ctx, { x: p.x, y: p.y, look: p.look, dir: p.dir, walk: p.walk, moving: p.moving, expr: p.expr, t: G.t, jump: p.jump, rot: p.rot, armsUp: p.armsUp });
      } else e.draw(ctx, G.t);
    }

    // iluminação
    const extra = [];
    if (playing) { extra.push({ x: G.player.x, y: G.player.y - 20, r: 190 }); if (G.mission.lights) extra.push(...G.mission.lights()); }
    World.drawLighting(ctx, G.t, view, zoom, extra);

    // por cima da iluminação: balões, dicas, partículas
    for (const n of G.npcs) if (n.bubble) CD.drawBubble(ctx, n.x, n.y - 58, n.bubble, { bold: true });
    if (playing) G.mission.drawTop(ctx, G.t);
    drawParticles(ctx);
    ctx.restore();
  }

  function drawParticles(c) {
    for (const q of G.particles) {
      const a = Math.max(0, Math.min(1, q.life / 0.5));
      c.save(); c.globalAlpha = a;
      if (q.type === 'text') {
        c.font = 'bold 14px Fredoka, sans-serif'; c.textAlign = 'center';
        c.lineWidth = 4; c.strokeStyle = '#12061f'; c.strokeText(q.text, q.x, q.y); c.fillStyle = q.color; c.fillText(q.text, q.x, q.y);
      } else if (q.type === 'heart') CD.drawHeart(c, q.x, q.y, q.size + 1, q.color);
      else if (q.type === 'star') { c.fillStyle = q.color; CD.drawStar(c, q.x, q.y, q.size + 1, q.size / 2.5, 5, q.rot); c.fill(); }
      else { c.fillStyle = q.color; c.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
      c.restore();
    }
  }

  /* ---------- artes animadas das telas (menu, cards, vitória...) ---------- */
  const L1 = CD.LOOKS.lauricia, L2 = CD.LOOKS.naty;
  function confetti(c, w, h, t, n) {
    const cols = ['#ff2ec4', '#2ec5ff', '#ffc233', '#7b2cff', '#3ee07a', '#fff'];
    for (let i = 0; i < n; i++) {
      const x = (i * 53 + t * 25 * (1 + (i % 3))) % w, y = (i * 97 + t * 55 * (1 + (i % 4))) % h;
      c.save(); c.translate(x, y); c.rotate(t * 3 + i); c.fillStyle = cols[i % cols.length]; c.fillRect(-3, -1.5, 6, 3); c.restore();
    }
  }
  function spotlight(c, x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const MINIS = [
    { el: 'menuArt', scr: 'scr-menu', draw(c, t, w, h) {
      spotlight(c, w / 2, h - 30, 180, 'rgba(255,46,196,.35)');
      CD.drawPerson(c, { x: w / 2 - 70, y: h - 18, look: L1, dir: 'down', scale: 2.6, t, expr: (t % 6) > 5 ? 'happy' : 'normal' });
      CD.drawPerson(c, { x: w / 2 + 70, y: h - 18, look: L2, dir: 'down', scale: 2.6, t: t + 1, expr: (t % 5) > 4 ? 'love' : 'normal', jump: Math.abs(Math.sin(t * 3)) * 3 });
      if ((t % 5) > 4) CD.drawHeart(c, w / 2 + 110, h - 170 - (t % 1) * 20, 8, '#ff2d6f');
      CD.drawDrink(c, w / 2 - 130, h - 30, CD.DRINKS[Math.floor(t / 2) % CD.DRINKS.length], t, 1.6);
    } },
    { el: 'introArt', scr: 'scr-intro', draw(c, t, w, h) {
      const look = CD.LOOKS[CD.Missions[introId].char];
      spotlight(c, w / 2, h - 40, 130, 'rgba(46,197,255,.35)');
      CD.drawPerson(c, { x: w / 2, y: h - 20, look, dir: ['down', 'right', 'down', 'left'][Math.floor(t / 1.5) % 4], scale: 3.4, t, moving: true, walk: t * 8 });
    } },
    { el: 'winArt', scr: 'scr-win', draw(c, t, w, h) {
      const look = CD.LOOKS[CD.Missions[G.missionId || 'bebidas'].char];
      spotlight(c, w / 2, h - 30, 150, 'rgba(255,194,51,.4)');
      confetti(c, w, h, t, 50);
      CD.drawPerson(c, { x: w / 2, y: h - 16, look, dir: 'down', scale: 2.8, t, armsUp: true, expr: G.missionId === 'solteiro' ? 'love' : 'happy', jump: Math.abs(Math.sin(t * 6)) * 14 });
    } },
    { el: 'loseArt', scr: 'scr-lose', draw(c, t, w, h) {
      const isB = G.missionId !== 'solteiro', look = CD.LOOKS[isB ? 'lauricia' : 'naty'];
      spotlight(c, w / 2, h - 30, 140, 'rgba(255,51,85,.3)');
      CD.drawPerson(c, { x: w / 2, y: h - 16, look, dir: 'down', scale: 2.8, t, expr: isB ? 'dizzy' : 'sad', rot: isB ? Math.sin(t * 4) * 0.25 : 0 });
      if (isB) { CD.drawTrap(c, w / 2 + 88, h - 18, t, 2.2); for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.57; c.fillStyle = '#ffe14d'; CD.drawStar(c, w / 2 + Math.cos(a) * 34, h - 150 + Math.sin(a) * 9, 7, 3, 5, a); c.fill(); } }
      else { c.fillStyle = '#556'; for (const dx of [-22, 0, 22]) { c.beginPath(); c.arc(w / 2 + dx, h - 178, 18, 0, 7); c.fill(); }
        c.strokeStyle = '#7fd1ff'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { const y = h - 160 + ((t * 120 + i * 23) % 60); c.beginPath(); c.moveTo(w / 2 - 30 + i * 8, y); c.lineTo(w / 2 - 32 + i * 8, y + 7); c.stroke(); } }
    } },
    { el: 'finalArt', scr: 'scr-final', draw(c, t, w, h) {
      for (let i = 0; i < 13; i++) { c.fillStyle = ['#ff2ec4', '#7b2cff', '#2ec5ff', '#ffc233'][(i + Math.floor(t * 3)) % 4]; c.globalAlpha = 0.5; c.fillRect(i * 40, h - 34, 38, 30); }
      c.globalAlpha = 1;
      spotlight(c, w / 2 - 80, h - 40, 140, 'rgba(255,46,196,.4)'); spotlight(c, w / 2 + 80, h - 40, 140, 'rgba(46,197,255,.4)');
      confetti(c, w, h, t, 70);
      CD.drawPerson(c, { x: w / 2 - 80, y: h - 20, look: L1, dir: 'down', scale: 3, t, armsUp: Math.sin(t * 2) > 0, expr: 'happy', jump: Math.abs(Math.sin(t * 5)) * 12 });
      CD.drawPerson(c, { x: w / 2 + 80, y: h - 20, look: L2, dir: 'down', scale: 3, t: t + 0.3, armsUp: Math.sin(t * 2) <= 0, expr: 'love', jump: Math.abs(Math.cos(t * 5)) * 12 });
      CD.drawDrink(c, w / 2 - 170, h - 30, CD.DRINKS[2], t, 1.8);
      CD.drawHeart(c, w / 2 + 170, h - 90 + Math.sin(t * 3) * 6, 12, '#ff2d6f');
    } },
  ];
  // cards da seleção
  document.querySelectorAll('.cardArt').forEach((cv, i) => {
    const look = CD.LOOKS[cv.dataset.char];
    MINIS.push({ el: cv, scr: 'scr-select', draw(c, t, w, h) {
      CD.drawPerson(c, { x: w / 2, y: h - 14, look, dir: 'down', scale: 3.2, t: t + i, expr: (t + i * 2) % 4 > 3.3 ? 'happy' : 'normal' });
    } });
  });

  function renderMinis(t) {
    for (const m of MINIS) {
      if ($(m.scr).classList.contains('hidden')) continue;
      const cv = typeof m.el === 'string' ? $(m.el) : m.el, c = cv.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      m.draw(c, t, cv.width, cv.height);
    }
  }

  /* =========================================================
     LOOP PRINCIPAL
     ========================================================= */
  let last = performance.now();
  function loop(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    G.t += dt;
    if (G.state === 'playing') { updatePlay(dt); updateParticles(dt); }
    else if (G.state === 'ended') { for (const n of G.npcs) n.update(dt, G.t); updateParticles(dt); }
    else if (G.state === 'menu') updateAttract(dt);
    G.shakeAmt *= Math.pow(0.002, dt);
    render();
    renderMinis(G.t);
    requestAnimationFrame(loop);
  }

  // as fontes podem chegar depois: refaz o cenário estático quando carregarem
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => World.rebuild());
  showScreen('scr-menu');
  requestAnimationFrame(loop);

  // exposto para depuração no console
  window.GAME = G;
})();
