/* =========================================================
   MISSÃO 1 — LAURICIA, A CACHACEIRA
   "CAMPO MINADO — A CAÇA ÀS BEBIDAS"
   Copos cobertos por guardanapos estão espalhados pelo Carpe Diem.
   Revele as bebidas colecionáveis; se revelar uma com a
   balinha misteriosa (objeto de fantasia) é GAME OVER.
   Cada bebida revelada mostra quantas balinhas há no raio do
   "faro" dela — igual ao número do campo minado.
   ========================================================= */
(function () {
  const CD = (window.CD = window.CD || {});
  CD.Missions = CD.Missions || {};
  const W = () => CD.World;

  const LEVELS = [
    { safe: 6, traps: 3, time: 100, radius: 240, npcs: 8, name: 'Esquenta' },
    { safe: 8, traps: 6, time: 120, radius: 225, npcs: 12, name: 'Casa Cheia' },
    { safe: 10, traps: 9, time: 140, radius: 210, npcs: 16, name: 'Saideira Lendária' },
  ];
  const FOUND_MSGS = ['Olha o que encontramos!', 'Achou! A noite é uma criança!', 'Mais uma pra coleção!', 'Isso é que é faro!'];
  const NUM_COLORS = ['#9aa0b5', '#3aa0ff', '#2fd16b', '#ff3b3b', '#b05cff', '#ff8c1a', '#00e0d0', '#ffffff'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const REACH = 58;

  CD.Missions.bebidas = {
    id: 'bebidas',
    char: 'lauricia',
    charName: 'LAURICIA',
    nick: 'A Cachaceira',
    title: 'CAMPO MINADO — A CAÇA ÀS BEBIDAS',
    winTitle: 'A LENDA SOBREVIVEU À CAÇA!',
    loseTitle: 'VOCÊ CAIU NO CAMPO MINADO! GAME OVER!',
    winMsgs: ['Nenhuma bebida ficou pra trás. O bar pede arrego!', 'O faro da Lauricia é patrimônio do Carpe Diem.', 'Coleção completa. Agora é só posar de lenda.'],
    loseMsgs: ['A balinha misteriosa venceu dessa vez...', 'Faltou desconfiar daquele copo, hein?', 'O campo minado não perdoa. Respira e tenta de novo!'],

    start(G) {
      this.G = G; this.level = 0; this.score = 0; this.elapsed = 0; this.combo = 0;
      this.collection = [];
      this.setupLevel();
    },

    setupLevel() {
      const G = this.G, L = LEVELS[this.level];
      this.state = 'play'; this.timer = 0;
      this.time = L.time; this.radius = L.radius; this.firstPick = true; this.found = 0;
      G.resetPlayer();
      // sorteia pontos com distância mínima entre si e longe do início
      const spots = W().SPOTS.slice().sort(() => Math.random() - 0.5);
      const chosen = [];
      for (const s of spots) {
        if (chosen.length >= L.safe + L.traps) break;
        if (dist(s, W().SPAWN) < 140) continue;
        if (chosen.some((o) => dist(o, s) < 75)) continue;
        chosen.push(s);
      }
      this.items = chosen.map((s, i) => ({
        x: s.x, y: s.y, where: s.where, trap: i < L.traps, revealed: false, flag: false,
        drink: pick(CD.DRINKS), num: 0, pop: 0,
      }));
      this.totalSafe = this.items.filter((i) => !i.trap).length;
      this.computeNumbers();
      G.npcs = G.makeAmbient(L.npcs, 6);
      G.banner('NÍVEL ' + (this.level + 1) + ': ' + L.name.toUpperCase(), 'Encontre ' + this.totalSafe + ' bebidas • ' + L.traps + ' balinhas escondidas');
      G.toast('Cuidado com a próxima escolha…');
    },

    computeNumbers() {
      for (const it of this.items) it.num = this.items.filter((o) => o !== it && o.trap && dist(o, it) <= this.radius).length;
    },

    update(dt) {
      const G = this.G, p = G.player;
      for (const it of this.items) if (it.pop > 0) it.pop = Math.max(0, it.pop - dt * 2);
      if (this.state === 'dying') {
        this.timer += dt; p.rot = Math.sin(this.timer * 9) * 0.35; p.expr = 'dizzy';
        if (this.timer > 2.4) { p.rot = 0; this.end(false); }
        return;
      }
      if (this.state === 'levelup') {
        this.timer += dt; p.armsUp = true; p.expr = 'happy'; p.jump = Math.abs(Math.sin(this.timer * 8)) * 8;
        if (this.timer > 2.2) {
          p.armsUp = false; p.jump = 0; p.expr = 'normal';
          if (this.level >= LEVELS.length - 1) this.end(true);
          else { this.level++; this.setupLevel(); }
        }
        return;
      }
      if (this.state !== 'play') return;
      this.time -= dt; this.elapsed += dt;
      if (this.time <= 10 && Math.floor(this.time + dt) !== Math.floor(this.time)) G.audio.play('tick');
      if (this.time <= 0) { this.time = 0; this.loseReason = 'time'; G.toast('O BAR VAI FECHAR! O TEMPO ACABOU!', 'bad'); this.state = 'dying'; this.timer = 0; G.audio.play('lose'); return; }
      // item mais próximo ao alcance
      let best = null, bd = REACH;
      for (const it of this.items) {
        if (it.revealed) continue;
        const d = Math.hypot(it.x - p.x, it.y - 10 - (p.y - 12));
        if (d < bd) { bd = d; best = it; }
      }
      this.near = best;
    },

    interact() {
      if (this.state !== 'play' || !this.near) return;
      if (this.near.flag) { this.G.toast('Tire a bandeirinha antes (Q / 🚩).'); return; }
      this.reveal(this.near);
    },

    alt() {
      if (this.state !== 'play' || !this.near) return;
      this.near.flag = !this.near.flag;
      this.G.audio.play('flag');
      this.G.toast(this.near.flag ? 'Marcado como suspeito! 🚩' : 'Bandeirinha removida.');
    },

    reveal(it) {
      const G = this.G;
      // a primeira escolha de cada nível é sempre segura (como no campo minado clássico)
      if (it.trap && this.firstPick) {
        const swap = this.items.find((o) => !o.trap && !o.revealed && o !== it);
        if (swap) { swap.trap = true; it.trap = false; this.computeNumbers(); }
      }
      this.firstPick = false;
      it.revealed = true; it.pop = 1;
      if (it.trap) {
        this.state = 'dying'; this.timer = 0; this.loseReason = 'trap';
        G.audio.play('boom'); G.shake(14); G.flash('rgba(255,60,200,.6)');
        G.burst(it.x, it.y - 30, { n: 40, colors: ['#ff3fb4', '#ffe14d', '#7df9ff'], type: 'star', speed: 260 });
        G.toast('VOCÊ CAIU NO CAMPO MINADO! GAME OVER!', 'bad');
        return;
      }
      this.found++; this.combo++;
      const pts = 100 + (this.combo - 1) * 25;
      this.score += pts;
      this.collection.push(it.drink);
      G.audio.play('collect');
      G.burst(it.x, it.y - 14, { n: 18, colors: [it.drink.color, '#fff', '#ffd23f'], type: 'spark', speed: 160 });
      G.floatText(it.x, it.y - 40, '+' + pts + ' ' + it.drink.name, it.drink.color);
      const left = this.totalSafe - this.found;
      if (left === 0) {
        const bonus = Math.ceil(this.time) * 5;
        this.score += bonus;
        G.audio.play('level');
        G.toast(this.level < LEVELS.length - 1 ? 'NÍVEL LIMPO! Bônus de tempo +' + bonus : 'A LENDA SOBREVIVEU À CAÇA!', 'good');
        this.state = 'levelup'; this.timer = 0;
      } else if (left <= 2) G.toast('Você está quase conseguindo! Faltam ' + left + '.', 'good');
      else if (it.num > 0) G.toast(it.num + (it.num > 1 ? ' balinhas' : ' balinha') + ' por perto… cuidado com a próxima escolha!');
      else G.toast(pick(FOUND_MSGS) + ' Área limpa por perto!', 'good');
    },

    end(win) {
      this.state = 'over';
      const G = this.G;
      G.finish(win, {
        score: this.score, time: this.elapsed,
        msg: pick(win ? this.winMsgs : this.loseMsgs),
        extra: win ? 'Bebidas na coleção: ' + this.collection.length
          : (this.loseReason === 'time' ? 'O tempo acabou no nível ' + (this.level + 1) + '.' : 'Caiu numa balinha no nível ' + (this.level + 1) + '.'),
      });
    },

    hud() {
      return {
        objective: '🍹 ' + this.found + '/' + this.totalSafe + '  •  🍬 ' + this.items.filter((i) => i.trap).length + '  •  Nível ' + (this.level + 1) + '/3',
        time: this.time, score: this.score,
      };
    },

    /* desenho dos itens no chão/mesas (antes dos personagens) */
    drawGround(c, t) {
      const p = this.G.player;
      for (const it of this.items) {
        if (!it.revealed) continue;
        if (Math.hypot(it.x - p.x, it.y - p.y) < 170 && !it.trap) {
          c.save(); c.setLineDash([6, 6]); c.lineDashOffset = -t * 20;
          c.strokeStyle = NUM_COLORS[Math.min(it.num, 7)] + '88'; c.lineWidth = 2;
          c.beginPath(); c.arc(it.x, it.y, this.radius, 0, Math.PI * 2); c.stroke(); c.restore();
        }
      }
      for (const it of this.items) {
        const s = 1 + it.pop * 0.6;
        if (!it.revealed) CD.drawCovered(c, it.x, it.y, t, it === this.near, it.flag);
        else if (it.trap) CD.drawTrap(c, it.x, it.y, t);
        else CD.drawDrink(c, it.x, it.y, it.drink, t, s);
      }
    },

    /* números e dicas por cima de tudo (legíveis mesmo no escuro) */
    drawTop(c, t) {
      for (const it of this.items) {
        if (!it.revealed || it.trap) continue;
        const col = NUM_COLORS[Math.min(it.num, 7)];
        c.save();
        c.fillStyle = '#12061f'; c.strokeStyle = col; c.lineWidth = 2;
        c.beginPath(); c.arc(it.x + 13, it.y - 30, 9, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = col; c.font = 'bold 12px "Press Start 2P", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(it.num), it.x + 13.5, it.y - 29);
        c.restore();
      }
      if (this.near && this.state === 'play') {
        CD.drawKeyHint(c, this.near.x, this.near.y - 30, t, this.near.flag ? 'Q' : 'E');
      }
    },

    lights() {
      return this.items.filter((i) => i.revealed).map((i) => ({ x: i.x, y: i.y - 10, r: 70, color: i.trap ? '#ff3fb4' : i.drink.color }));
    },
  };
})();
