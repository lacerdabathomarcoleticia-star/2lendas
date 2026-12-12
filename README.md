# AS 2 LENDAS DO CARPE DIEM 🎮

Jogo 2D de navegador (HTML5 + CSS3 + JavaScript puro, Canvas). Sem dependências.

## Como rodar no VS Code
**Opção 1 (mais simples):** dê dois cliques em `index.html`; ele abre direto no navegador.

**Opção 2 (recomendada):**
1. Abra a pasta `carpe-diem-game` no VS Code (Arquivo → Abrir Pasta).
2. Instale a extensão **Live Server** (Ritwick Dey).
3. Clique com o botão direito em `index.html` → **Open with Live Server**.
4. Para jogar no celular: com o PC e o celular no mesmo Wi-Fi, abra no celular
   `http://IP-DO-PC:5500` (o Live Server mostra a porta).

## Controles
- WASD / setas: andar • E / Espaço: interagir • Q: bandeirinha / recusar
- P / Esc: pausar • M: som
- Celular: joystick virtual + botões E e 🚩

## Estrutura
```
index.html            telas e HUD
style.css             visual neon
script.js             núcleo: estados, loop, câmera, entrada, telas
js/audio.js           sons e música sintetizados (Web Audio)
js/art.js             desenho das personagens, bebidas e objetos (Canvas)
js/world.js           mapa do Carpe Diem, colisões, NPCs, iluminação
js/mission-bebidas.js Missão da Lauricia: Campo Minado
js/mission-solteiro.js Missão da Naty: Operação Solteiro
assets/               pastas reservadas para trocar desenhos/sons por arquivos reais
```

## Trocando a arte
Todos os desenhos são gerados por código. Para usar imagens próprias, coloque-as
em `assets/` e troque a função correspondente em `js/art.js` (ex.: `CD.drawPerson`)
por um `ctx.drawImage(...)`.

O progresso fica salvo no navegador (localStorage). No final do jogo dá pra zerar.
