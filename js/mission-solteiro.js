/* =========================================================
   MISSÃO 2 — NATY, A PEGADORA
   "OPERAÇÃO SOLTEIRO"
   Vários meninos circulam pelo Carpe Diem. Converse com eles,
   interprete as pistas e escolha só os solteiros.
   Detalhe: o "radar" da Naty vive apontando pro cara errado.
   ========================================================= */
(function () {
  const CD = (window.CD = window.CD || {});
  CD.Missions = CD.Missions || {};

  const NAMES = ['Caio', 'Diego', 'Rafa', 'Léo', 'Thiago', 'Bruno', 'Igor', 'Matheus', 'Pedro', 'Vini', 'Gabriel', 'Lucas', 'Davi', 'Enzo'];
  const SINGLE = [
    'Vim sozinho hoje.',
    'Estou esperando meus amigos.',
    'Estou solteiro há bastante tempo.',
    'Minha mãe pergunta todo domingo quando eu vou arrumar alguém…',
    'Meus amigos me trouxeram pra desencalhar, acredita?',
    'Ninguém pra dividir a batata frita comigo hoje.',
    'Terminei faz uns meses. Tô de boa, juro.',
    'Só vim dançar e conhecer gente nova.',
    'Meu status no app de namoro é "procurando".',
    'Hoje é dia de sair com os amigos… e só os amigos.',
  ];
  const TAKEN = [
    'Minha namorada está ali na pista.',
    'Tô segurando a bolsa da minha namorada.',
    'Faz três anos que tô com a Júlia, acredita?',
    'Minha noiva foi no banheiro, já volta.',
    'Ela tá me olhando daqui… melhor não.',
    'Comprei uma aliança mês passado!',
    'Meu amor foi pegar uma bebida pra gente.',
    'Solteiro? Eu? Kkkk minha namorada ia amar ouvir isso.',
    'Vim comemorar meu aniversário de namoro!',
    'Tô só esperando minha mina sair do banheiro.',
  ];
  const NATY_THOUGHTS = [
    'Certeza que ESSE é solteiro!', 'O radar apitou forte aqui…', 'Hmm… cheiro de solteiro.',
    'Esse tá me olhando, tô sentindo.', 'Meu sexto sentido diz que sim!', 'Sei não, hein…', 'Esse tem cara de comprometido…',
  ];
  const GF_LINES = ['OI?? ELE É MEU!', 'Tá olhando o quê, querida?', 'Amor, quem é essa?', 'Sai pra lá, ele tem dona!'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => a.sort(() => Math.random() - 0.5);
  const REACH = 46;

  CD.Missions.solteiro = {
    id: 'solteiro',
    char: 'naty',
    charName: 'NATY',
    nick: 'A Pegadora',
    title: 'OPERAÇÃO SOLTEIRO',
    winTitle: 'O RADAR NÃO FALHA!',
    loseTitle: 'O RADAR QUEIMOU!',
    winMsgs: ['Pela primeira vez na história, a Naty acertou TODOS!', 'O radar estava em dia (com uma ajudinha sua).', 'Os solteiros do Carpe Diem foram devidamente mapeados.'],
    loseMsgs: ['Errou de novo, Naty… clássico.', 'Três namoradas bravas depois… melhor ir pro banheiro se esconder.', 'O radar da Naty precisa de manutenção urgente.'],

    start(G) {
      this.G = G; this.score = 0; this.elapsed = 0; this.time = 150; this.strikes = 0; this.maxStrikes = 3;
      this.found = 0; this.totalSingles = 5; this.state = 'play'; this.timer = 0; this.dialog = null;
      this.radarT = 0; this.radar = [];
      G.resetPlayer();
      const names = shuffle(NAMES.slice()), sl = shuffle(SINGLE.slice()), tl = shuffle(TAKEN.slice());
      this.boys = [];
      for (let i = 0; i < 13; i++) {
        const single = i < this.totalSingles;
        const p = CD.World.randomPoint();
        const b = new CD.World.NPC(CD.randomLook('m'), p.x, p.y, { speed: 40 + Math.random() * 30 });
        Object.assign(b, { name: names[i], single, line: single ? sl[i % sl.length] : tl[i % tl.length], resolved: null, isBoy: true });
        this.boys.push(b);
      }
      shuffle(this.boys);
      // meninas dançando + algumas circulando (só ambiente)
      const extra = G.makeAmbient(0, 7, 'f');
      this.gfs = [];
      G.npcs = this.boys.concat(extra);
      G.banner('OPERAÇÃO SOLTEIRO', 'Ache os ' + this.totalSingles + ' solteiros • 3 foras e acabou');
      G.toast('Tem alguém solteiro por aqui?');
    },

    update(dt) {
      const G = this.G, p = G.player;
      if (this.state === 'ending') {
        this.timer += dt;
        if (this.win) { p.armsUp = true; p.expr = 'love'; p.jump = Math.abs(Math.sin(this.timer * 8)) * 8; }
        else { p.expr = 'sad'; p.rot = Math.sin(this.timer * 3) * 0.1; }
        if (this.timer > 2.4) { p.armsUp = false; p.jump = 0; p.rot = 0; this.end(this.win); }
        return;
      }
      if (this.state !== 'play') return;
      this.gfs = this.gfs.filter((g) => { g.life -= dt; return g.life > -6; });
      for (const g of this.gfs) if (g.life <= 0 && g.frozen) { g.frozen = false; g.expr = 'normal'; g.boy.frozen = false; g.boy.expr = 'normal'; }
      if (this.dialog) return; // tempo congela enquanto conversa? não: continua correndo
    },

    tick(dt) { // roda sempre (inclusive com diálogo aberto)
      if (this.state !== 'play') return;
      const G = this.G, p = G.player;
      this.time -= dt; this.elapsed += dt;
      if (this.time <= 10 && Math.floor(this.time + dt) !== Math.floor(this.time)) G.audio.play('tick');
      if (this.time <= 0) { this.time = 0; this.closeDialog(); this.lose('time'); return; }
      // radar "quebrado": pisca em 2 meninos aleatórios (acerta pouco)
      this.radarT -= dt;
      if (this.radarT <= 0) {
        this.radarT = 6;
        const open = this.boys.filter((b) => !b.resolved);
        this.radar = shuffle(open.slice()).slice(0, 2);
      }
      if (!this.dialog) {
        let best = null, bd = REACH;
        for (const b of this.boys) {
          if (b.resolved) continue;
          const d = Math.hypot(b.x - p.x, b.y - p.y);
          if (d < bd) { bd = d; best = b; }
        }
        this.near = best;
      }
    },

    interact() {
      if (this.state !== 'play') return;
      if (this.dialog) { this.choose(true); return; }
      if (!this.near) return;
      const b = this.near, p = this.G.player;
      b.frozen = true;
      b.dir = Math.abs(p.x - b.x) > Math.abs(p.y - b.y) ? (p.x > b.x ? 'right' : 'left') : (p.y > b.y ? 'down' : 'up');
      this.dialog = b;
      this.G.openDialog({
        name: b.name, text: b.line, look: b.look,
        thought: '💭 Naty: "' + pick(NATY_THOUGHTS) + '"',
        onYes: () => this.choose(true), onNo: () => this.choose(false),
      });
    },

    alt() { if (this.dialog) this.choose(false); },

    closeDialog() {
      if (!this.dialog) return;
      if (!this.dialog.resolved) this.dialog.frozen = false;
      this.dialog = null; this.G.closeDialog();
    },

    choose(yes) {
      const G = this.G, b = this.dialog;
      if (!b) return;
      this.closeDialog();
      const p = G.player;
      if (!yes) { G.toast('Continue procurando!'); G.audio.play('click'); return; }
      if (b.single) {
        b.resolved = 'single'; b.frozen = false; b.mode = 'dance'; b.expr = 'love';
        this.found++;
        const pts = 200 + Math.ceil(this.time);
        this.score += pts;
        p.expr = 'love'; setTimeoutSafe(G, () => { if (p.expr === 'love') p.expr = 'normal'; }, 1.6);
        G.audio.play('heart');
        G.burst(b.x, b.y - 40, { n: 16, colors: ['#ff2d6f', '#ff8fb8', '#fff'], type: 'heart', speed: 120 });
        G.floatText(b.x, b.y - 60, '+' + pts + ' SOLTEIRO!', '#ff4fa3');
        b.say('Opa! Bora dançar? 😏', 3);
        if (this.found >= this.totalSingles) { G.toast('O RADAR NÃO FALHA!', 'good'); G.audio.play('win'); this.state = 'ending'; this.win = true; this.timer = 0; }
        else G.toast('Você encontrou um solteiro! (' + this.found + '/' + this.totalSingles + ')', 'good');
      } else {
        b.resolved = 'taken'; this.strikes++;
        this.score = Math.max(0, this.score - 100);
        G.audio.play('wrong'); G.shake(8); G.flash('rgba(255,40,60,.35)');
        G.floatText(b.x, b.y - 60, '-100', '#ff3b3b');
        p.expr = 'sad'; setTimeoutSafe(G, () => { if (p.expr === 'sad') p.expr = 'normal'; }, 1.8);
        // a namorada aparece brava!
        const pos = { x: b.x + 22, y: b.y };
        if (CD.World.collides(pos.x, pos.y)) pos.x = b.x - 22;
        const gf = new CD.World.NPC(CD.randomLook('f'), pos.x, pos.y, { speed: 60 });
        gf.expr = 'angry'; gf.frozen = true; gf.dir = 'left'; gf.life = 3.2; gf.boy = b; gf.say(pick(GF_LINES), 3.2);
        b.frozen = true; b.expr = 'sad'; b.say('Foi mal… 😬', 2.5);
        this.gfs.push(gf); G.npcs.push(gf);
        if (this.strikes >= this.maxStrikes) this.lose('strikes');
        else G.toast('Esse já tem dona! (' + this.strikes + '/' + this.maxStrikes + ' foras)', 'bad');
      }
    },

    lose(reason) {
      this.loseReason = reason; this.win = false; this.state = 'ending'; this.timer = 0;
      this.G.audio.play('lose');
      this.G.toast(reason === 'time' ? 'A FESTA ACABOU! O TEMPO ESGOTOU!' : 'TRÊS FORAS! O RADAR QUEIMOU!', 'bad');
    },

    end(win) {
      this.state = 'over';
      this.G.finish(win, {
        score: this.score, time: this.elapsed, msg: pick(win ? this.winMsgs : this.loseMsgs),
        extra: win ? 'Foras levados: ' + this.strikes : 'Solteiros encontrados: ' + this.found + '/' + this.totalSingles,
      });
    },

    hud() {
      return { objective: '💘 ' + this.found + '/' + this.totalSingles + '  •  ❌ ' + this.strikes + '/' + this.maxStrikes, time: this.time, score: this.score };
    },

    drawGround(c, t) {
      // marcador do radar quebrado da Naty
      for (const b of this.radar) {
        if (b.resolved) continue;
        const r = 18 + Math.sin(t * 6) * 4;
        c.save(); c.strokeStyle = 'rgba(255,79,163,.8)'; c.lineWidth = 2; c.setLineDash([4, 4]);
        c.beginPath(); c.ellipse(b.x, b.y, r, r * 0.4, 0, 0, Math.PI * 2); c.stroke(); c.restore();
      }
    },

    drawTop(c, t) {
      for (const b of this.boys) {
        if (b.resolved === 'single') CD.drawHeart(c, b.x, b.y - 66 - Math.sin(t * 4) * 3, 6, '#ff2d6f');
        else if (b.resolved === 'taken') {
          c.save(); c.font = '14px sans-serif'; c.textAlign = 'center'; c.fillText('💍', b.x, b.y - 62); c.restore();
        } else if (this.radar.includes(b)) {
          c.save(); c.globalAlpha = 0.6 + Math.sin(t * 8) * 0.4;
          c.font = 'bold 10px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ff4fa3';
          c.fillText('📡 radar?', b.x, b.y - 64); c.restore();
        }
      }
      if (this.near && !this.dialog && this.state === 'play') CD.drawKeyHint(c, this.near.x, this.near.y - 58, t, 'E');
    },

    lights() { return this.boys.filter((b) => b.resolved === 'single').map((b) => ({ x: b.x, y: b.y - 20, r: 80, color: '#ff2d6f' })); },
  };

  /** Pequeno temporizador baseado no relógio do jogo (respeita a pausa). */
  function setTimeoutSafe(G, fn, secs) { G.later(fn, secs); }
})();
