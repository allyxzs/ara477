// pagina.ts — a bancada do ARA 477 Foco.
//
// UI-objeto: um timer mecânico de cozinha de esmalte vermelho sobre a
// bancada de madeira, parede de azulejos atrás. O mostrador gira de
// verdade: arrastar o anel acerta os minutos (com clique de catraca),
// e durante a contagem ele gira sozinho de volta até o zero, quando o
// sino toca. Ao lado, a caderneta de receita guarda tarefa e tempos, e
// o cupom de papel lista as sessões do dia. CSS/SVG à mão, fontes do
// sistema, zero CDN — funciona offline, só em 127.0.0.1.

export function paginaHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 477 · Foco — timer mecânico de cozinha</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; color: #33302a;
    font-family: Georgia, "Times New Roman", serif;
    background:
      repeating-linear-gradient(0deg, transparent 0 53px, #d7e4d8 53px 54px),
      repeating-linear-gradient(90deg, transparent 0 53px, #d7e4d8 53px 54px),
      #eef4ec;
  }
  header { padding: 22px 30px 0; display: flex; align-items: baseline; gap: 16px; flex-wrap: wrap; }
  header h1 { margin: 0; font-size: 34px; letter-spacing: .5px; }
  header h1 .vermelho { color: #c0392b; }
  header p { margin: 0; font-style: italic; color: #6b6250; font-size: 17px; }
  main {
    display: flex; gap: 34px; flex-wrap: wrap; justify-content: center;
    align-items: flex-start; padding: 18px 24px 0;
  }
  /* ---------- o timer mecânico ---------- */
  .bancada { text-align: center; }
  .timer {
    position: relative; width: 380px; height: 380px; margin: 26px auto 0;
    filter: drop-shadow(0 22px 18px rgba(60, 40, 20, .35));
  }
  .sino {
    position: absolute; top: -30px; left: 50%; transform: translateX(-50%);
    width: 92px; height: 46px; z-index: 3;
    background: radial-gradient(ellipse at 38% 30%, #f7dc8a, #d4a017 70%, #a67c0a);
    border-radius: 92px 92px 8px 8px; border: 2px solid #8a6408;
  }
  .sino::after {
    content: ""; position: absolute; top: -14px; left: 50%; transform: translateX(-50%);
    width: 16px; height: 16px; border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #f7dc8a, #a67c0a);
    border: 2px solid #8a6408;
  }
  .sino.tocando { animation: sino .16s ease-in-out 12 alternate; }
  @keyframes sino { from { transform: translateX(-54%) rotate(-4deg); } to { transform: translateX(-46%) rotate(4deg); } }
  .corpo {
    position: absolute; inset: 0; border-radius: 50%;
    background: radial-gradient(circle at 36% 30%, #e74c3c, #c0392b 58%, #922b21 100%);
    border: 3px solid #7b241c;
  }
  .anel {
    position: absolute; inset: 14px; border-radius: 50%; cursor: grab;
    background:
      repeating-conic-gradient(#922b21 0deg 3deg, #c0392b 3deg 6deg);
    touch-action: none; user-select: none; -webkit-user-select: none;
  }
  .anel:active { cursor: grabbing; }
  .mostrador {
    position: absolute; inset: 34px; border-radius: 50%; overflow: hidden;
    background: radial-gradient(circle at 38% 32%, #fdf6e3, #f3e5c3 72%, #e2cfa3);
    border: 2px solid #b8a888; box-shadow: inset 0 4px 14px rgba(90, 70, 30, .35);
  }
  .disco { position: absolute; inset: 0; will-change: transform; }
  .disco svg { width: 100%; height: 100%; display: block; }
  .ponteiro {
    position: absolute; top: 22px; left: 50%; transform: translateX(-50%); z-index: 4;
    width: 0; height: 0; border-left: 13px solid transparent;
    border-right: 13px solid transparent; border-top: 26px solid #33302a;
    filter: drop-shadow(0 2px 2px rgba(0,0,0,.3));
  }
  .centro {
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 4;
    width: 118px; height: 118px; border-radius: 50%; text-align: center;
    background: radial-gradient(circle at 36% 30%, #e74c3c, #c0392b 65%, #922b21);
    border: 3px solid #7b241c; color: #fdf6e3;
    display: flex; flex-direction: column; justify-content: center;
    box-shadow: 0 4px 10px rgba(60, 20, 10, .4);
  }
  .centro .tempo { font-size: 30px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
  .centro .fase { font-size: 14px; font-style: italic; margin-top: 5px; }
  .centro .ciclo { font-size: 12px; opacity: .85; margin-top: 2px; }
  .pes { display: flex; justify-content: space-between; width: 300px; margin: -6px auto 0; }
  .pe {
    width: 56px; height: 40px; background: linear-gradient(#8a5a33, #6e4525);
    clip-path: polygon(18% 0, 82% 0, 100% 100%, 0 100%);
  }
  .sombra { width: 330px; height: 26px; margin: 2px auto 0; border-radius: 50%;
    background: radial-gradient(ellipse, rgba(60,40,20,.4), transparent 70%); }
  .botoes { margin-top: 14px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  button {
    font-family: inherit; font-size: 16px; cursor: pointer; color: #fdf6e3;
    background: linear-gradient(#d64541, #b03a2e); border: 2px solid #7b241c;
    border-radius: 999px; padding: 10px 22px; box-shadow: 0 3px 0 #7b241c;
  }
  button:active { transform: translateY(2px); box-shadow: 0 1px 0 #7b241c; }
  button.secundario { background: linear-gradient(#fdf6e3, #e8dcc0); color: #6b4f2a; border-color: #b8a888; box-shadow: 0 3px 0 #b8a888; }
  .dica { color: #6b6250; font-style: italic; font-size: 14px; margin-top: 10px; }
  /* ---------- caderneta de receita ---------- */
  .caderneta {
    width: 340px; background: #fffdf4; border: 1px solid #d8cdb2; border-radius: 4px;
    box-shadow: 0 12px 24px rgba(60, 40, 20, .22); padding: 20px 22px 18px 34px;
    background-image:
      linear-gradient(90deg, transparent 24px, #e8a0a0 24px, #e8a0a0 25px, transparent 25px),
      repeating-linear-gradient(0deg, transparent 0 27px, #dbe4ea 27px 28px);
    transform: rotate(-.6deg);
  }
  .caderneta h2 { margin: 0 0 4px; font-size: 21px; }
  .caderneta label { display: block; font-size: 14px; color: #6b6250; margin-top: 12px; }
  .caderneta input[type="text"] {
    width: 100%; font-family: inherit; font-size: 17px; padding: 5px 6px;
    border: none; border-bottom: 2px dashed #b8a888; background: transparent; color: #33302a;
  }
  .tempos { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; }
  .tempos input {
    width: 58px; font-family: inherit; font-size: 16px; padding: 3px 5px;
    border: 1px solid #d8cdb2; border-radius: 4px; background: #fff; color: #33302a;
  }
  .caderneta .aplicar { margin-top: 14px; font-size: 14px; padding: 7px 16px; }
  .erro { color: #b03a2e; font-size: 14px; min-height: 18px; margin-top: 8px; font-style: italic; }
  /* ---------- quadro de estatísticas + cupom ---------- */
  .coluna { width: 340px; display: flex; flex-direction: column; gap: 22px; }
  .quadro {
    background: #2e4038; color: #f2f5ee; border: 10px solid #8a613c; border-radius: 4px;
    padding: 14px 20px 16px; box-shadow: 0 12px 24px rgba(60, 40, 20, .28);
    transform: rotate(.5deg);
  }
  .quadro h2 { margin: 0 0 8px; font-size: 19px; font-weight: 400; letter-spacing: 1px; }
  .quadro .linha { display: flex; justify-content: space-between; font-size: 16px; padding: 2px 0; }
  .quadro .linha b { font-variant-numeric: tabular-nums; }
  .tomates { font-size: 19px; letter-spacing: 4px; margin-top: 6px; min-height: 24px; }
  .cupom {
    background: #fffef8; padding: 16px 20px 22px; font-family: "Courier New", monospace;
    font-size: 13.5px; color: #44403a; box-shadow: 0 10px 20px rgba(60,40,20,.2);
    clip-path: polygon(0 0, 100% 0, 100% calc(100% - 8px), 97.5% 100%, 95% calc(100% - 8px),
      92.5% 100%, 90% calc(100% - 8px), 87.5% 100%, 85% calc(100% - 8px), 82.5% 100%,
      80% calc(100% - 8px), 77.5% 100%, 75% calc(100% - 8px), 72.5% 100%, 70% calc(100% - 8px),
      67.5% 100%, 65% calc(100% - 8px), 62.5% 100%, 60% calc(100% - 8px), 57.5% 100%,
      55% calc(100% - 8px), 52.5% 100%, 50% calc(100% - 8px), 47.5% 100%, 45% calc(100% - 8px),
      42.5% 100%, 40% calc(100% - 8px), 37.5% 100%, 35% calc(100% - 8px), 32.5% 100%,
      30% calc(100% - 8px), 27.5% 100%, 25% calc(100% - 8px), 22.5% 100%, 20% calc(100% - 8px),
      17.5% 100%, 15% calc(100% - 8px), 12.5% 100%, 10% calc(100% - 8px), 7.5% 100%,
      5% calc(100% - 8px), 2.5% 100%, 0 calc(100% - 8px));
  }
  .cupom h2 { font-size: 15px; text-align: center; margin: 0 0 4px; letter-spacing: 2px; }
  .cupom .risco { border-top: 1px dashed #999; margin: 8px 0; }
  .cupom .sessao { display: flex; justify-content: space-between; gap: 8px; padding: 1.5px 0; }
  .cupom .vazio { text-align: center; color: #8a8478; font-style: italic; }
  footer {
    margin-top: 30px; padding: 16px 30px 22px; color: #fdf6e3; font-size: 14.5px;
    background: linear-gradient(#a67c52, #8a613c 12%, #7a5533);
    display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  }
  footer code { background: rgba(0,0,0,.22); padding: 1px 7px; border-radius: 4px; }
</style>
</head>
<body>
<header>
  <h1>ARA 477 · <span class="vermelho">Foco</span></h1>
  <p>Gire a corda, foque até o sino.</p>
</header>
<main>
  <section class="bancada" aria-label="Timer mecânico">
    <div class="timer">
      <div class="sino" id="sino"></div>
      <div class="corpo"></div>
      <div class="anel" id="anel" title="Arraste para girar o mostrador e acertar os minutos"></div>
      <div class="mostrador">
        <div class="disco" id="disco"></div>
      </div>
      <div class="ponteiro"></div>
      <div class="centro">
        <div class="tempo" id="tempo">25:00</div>
        <div class="fase" id="fase">Foco</div>
        <div class="ciclo" id="ciclo">ciclo 1 de 4</div>
      </div>
    </div>
    <div class="pes"><div class="pe"></div><div class="pe"></div></div>
    <div class="sombra"></div>
    <div class="botoes">
      <button id="btn-iniciar">Girar a corda</button>
      <button id="btn-pausar" class="secundario">Segurar</button>
      <button id="btn-pular" class="secundario">Pular fase</button>
      <button id="btn-zerar" class="secundario">Zerar</button>
    </div>
    <p class="dica">Arraste o anel vermelho para acertar os minutos — a catraca clica a cada 5.</p>
  </section>

  <section class="caderneta" aria-label="Caderneta de receita">
    <h2>Receita do foco</h2>
    <label for="tarefa">Tarefa desta rodada</label>
    <input type="text" id="tarefa" placeholder="ex.: Escrever README" maxlength="120">
    <div class="tempos">
      <label>Foco (min)<br><input type="number" id="cfg-foco" min="1" max="120" value="25"></label>
      <label>Pausa (min)<br><input type="number" id="cfg-pausa" min="1" max="60" value="5"></label>
      <label>Pausa longa (min)<br><input type="number" id="cfg-longa" min="1" max="90" value="15"></label>
      <label>Focos até a longa<br><input type="number" id="cfg-ciclos" min="2" max="12" value="4"></label>
    </div>
    <button class="aplicar" id="btn-config">Anotar na caderneta</button>
    <div class="erro" id="erro"></div>
  </section>

  <div class="coluna">
    <section class="quadro" aria-label="Estatísticas de hoje">
      <h2>HOJE NA COZINHA</h2>
      <div class="linha"><span>Focos concluídos</span><b id="st-focos">0</b></div>
      <div class="linha"><span>Minutos de foco</span><b id="st-minutos">0</b></div>
      <div class="linha"><span>Pausas</span><b id="st-pausas">0</b></div>
      <div class="linha"><span>Conclusão</span><b id="st-taxa">—</b></div>
      <div class="tomates" id="st-tomates" title="Um tomate por foco concluído"></div>
    </section>
    <section class="cupom" aria-label="Sessões de hoje">
      <h2>*** SESSÕES DE HOJE ***</h2>
      <div class="risco"></div>
      <div id="sessoes"><p class="vazio">nenhuma sessão ainda — gire a corda</p></div>
      <div class="risco"></div>
      <div class="sessao"><span>obrigado pela visita</span><span>127.0.0.1</span></div>
    </section>
  </div>
</main>
<footer>
  <span>100% local e privado: sessões gravadas só no seu disco, nada vai para a nuvem.</span>
  <span>API: <code>GET /api/estado</code> · <code>POST /api/iniciar</code> · <code>GET /api/estatisticas</code></span>
</footer>
<script>
"use strict";
const $ = (id) => document.getElementById(id);
let estado = null;
let minutosMostrador = 25;   // posição do anel quando parado no início
let arrastando = false;

// Disco do mostrador: números de 0 a 55 e cunha vermelha do tempo restante.
function desenharDisco() {
  const cx = 156, cy = 156, r = 156;
  let partes = "";
  const restanteMin = estado ? estado.restanteSeg / 60 : minutosMostrador;
  const fracao = Math.min(restanteMin, 60) / 60;
  if (fracao > 0.001) {
    const ang = fracao * Math.PI * 2;
    const x = cx + (r - 16) * Math.sin(ang), y = cy - (r - 16) * Math.cos(ang);
    const grande = fracao > 0.5 ? 1 : 0;
    partes += '<path d="M ' + cx + ' ' + cy + ' L ' + cx + ' ' + (cy - r + 16) +
      ' A ' + (r - 16) + ' ' + (r - 16) + ' 0 ' + grande + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) +
      ' Z" fill="#e74c3c" opacity="0.8"/>';
  }
  for (let min = 0; min < 60; min += 1) {
    const ang = (min / 60) * Math.PI * 2;
    const maior = min % 5 === 0;
    const r1 = r - 8, r2 = r - (maior ? 26 : 16);
    partes += '<line x1="' + (cx + r1 * Math.sin(ang)).toFixed(1) + '" y1="' + (cy - r1 * Math.cos(ang)).toFixed(1) +
      '" x2="' + (cx + r2 * Math.sin(ang)).toFixed(1) + '" y2="' + (cy - r2 * Math.cos(ang)).toFixed(1) +
      '" stroke="#33302a" stroke-width="' + (maior ? 3.5 : 1.4) + '" stroke-linecap="round"/>';
    if (maior) {
      const rt = r - 48;
      partes += '<text x="' + (cx + rt * Math.sin(ang)).toFixed(1) + '" y="' + (cy - rt * Math.cos(ang) + 7).toFixed(1) +
        '" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="21" fill="#33302a">' + min + '</text>';
    }
  }
  $("disco").innerHTML = '<svg viewBox="0 0 312 312">' + partes + '</svg>';
}

function formatar(seg) {
  seg = Math.max(0, Math.floor(seg));
  const m = Math.floor(seg / 60), s = seg % 60;
  return m + ":" + String(s).padStart(2, "0");
}
const ROTULOS = { "foco": "Foco", "pausa": "Pausa — estique as pernas", "pausa-longa": "Pausa longa — café!" };

function pintar() {
  if (!estado) return;
  $("tempo").textContent = formatar(estado.restanteSeg);
  $("fase").textContent = ROTULOS[estado.fase] + (estado.rodando ? "" : " (parado)");
  $("ciclo").textContent = "ciclo " + estado.ciclo + " de " + estado.config.ciclosAtePausaLonga +
    " · " + estado.focosConcluidos + " foco(s) no total";
  $("btn-iniciar").textContent = estado.rodando ? "Girando…" :
    (estado.restanteSeg < estado.totalSeg ? "Continuar girando" : "Girar a corda");
  // O disco gira de volta conforme o tempo passa: 60 min = uma volta.
  const giro = -((estado.totalSeg - estado.restanteSeg) / 60) * 6;
  $("disco").style.transform = "rotate(" + giro + "deg)";
  desenharDisco();
}

let audio = null;
function clique() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = "square"; o.frequency.value = 1900;
    g.gain.setValueAtTime(0.05, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.04);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.05);
  } catch (e) { /* sem som, sem problema */ }
}
function sino() {
  $("sino").classList.remove("tocando"); void $("sino").offsetWidth;
  $("sino").classList.add("tocando");
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    [1568, 2093, 2637].forEach((freq, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      const t = audio.currentTime + i * 0.18;
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.75);
    });
  } catch (e) { /* idem */ }
}

async function chamar(caminho, corpo) {
  const opcoes = { method: corpo === undefined ? "GET" : "POST", headers: {} };
  if (corpo !== undefined) {
    opcoes.headers["Content-Type"] = "application/json";
    opcoes.body = JSON.stringify(corpo);
  }
  const resposta = await fetch(caminho, opcoes);
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || ("HTTP " + resposta.status));
  return dados;
}
function mostrarErro(erro) { $("erro").textContent = erro ? erro.message : ""; }

async function atualizar() {
  try {
    const anterior = estado;
    estado = await chamar("/api/estado");
    if (anterior && anterior.rodando && !estado.rodando &&
        anterior.fase !== estado.fase) sino();
    pintar();
    const e = await chamar("/api/estatisticas");
    $("st-focos").textContent = e.focosConcluidos + " de " + e.focos;
    $("st-minutos").textContent = e.minutosFoco;
    $("st-pausas").textContent = e.pausas + " curtas + " + e.pausasLongas + " longa";
    $("st-taxa").textContent = e.taxaConclusao === null ? "—" : e.taxaConclusao + "%";
    $("st-tomates").textContent = "🍅".repeat(Math.min(e.focosConcluidos, 12));
    const lista = await chamar("/api/sessoes");
    const hoje = e.data;
    const doDia = lista.sessoes.filter((s) => s.inicio.slice(0, 10) === hoje).slice(-9).reverse();
    $("sessoes").innerHTML = doDia.length === 0
      ? '<p class="vazio">nenhuma sessão ainda — gire a corda</p>'
      : doDia.map((s) => {
          const hora = s.inicio.slice(11, 16);
          const nome = (s.tarefa || ROTULOS[s.fase].split(" —")[0]).slice(0, 20);
          const min = Math.round(s.duracaoSeg / 60 * 10) / 10;
          return '<div class="sessao"><span>' + hora + " " +
            nome.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</span><span>" +
            min + " min " + (s.concluida ? "✓" : "✗") + "</span></div>";
        }).join("");
    mostrarErro(null);
  } catch (erro) { mostrarErro(erro); }
}

// Arrastar o anel gira o mostrador e acerta os minutos (passo de 1 min).
const anel = $("anel");
function anguloDoPonteiro(evento) {
  const caixa = anel.getBoundingClientRect();
  const x = evento.clientX - (caixa.left + caixa.width / 2);
  const y = evento.clientY - (caixa.top + caixa.height / 2);
  let graus = Math.atan2(x, -y) * 180 / Math.PI; // 0 no topo, horário
  if (graus < 0) graus += 360;
  return graus;
}
anel.addEventListener("pointerdown", (evento) => {
  if (estado && estado.rodando) return;
  arrastando = true; anel.setPointerCapture(evento.pointerId);
  moverAnel(evento);
});
anel.addEventListener("pointermove", (evento) => { if (arrastando) moverAnel(evento); });
anel.addEventListener("pointerup", async () => {
  if (!arrastando) return;
  arrastando = false;
  try {
    estado = await chamar("/api/iniciar", { minutos: minutosMostrador, tarefa: $("tarefa").value, apenasAcertar: true });
    pintar();
  } catch (erro) { mostrarErro(erro); atualizar(); }
});
function moverAnel(evento) {
  const minutos = Math.max(1, Math.min(60, Math.round(anguloDoPonteiro(evento) / 6) || 60));
  if (minutos !== minutosMostrador) {
    minutosMostrador = minutos;
    if (minutos % 5 === 0) clique();
  }
  if (estado) {
    estado = Object.assign({}, estado, {
      totalSeg: minutos * 60, restanteSeg: minutos * 60, rodando: false,
    });
    pintar();
  }
}

$("btn-iniciar").addEventListener("click", async () => {
  try {
    estado = await chamar("/api/iniciar", { tarefa: $("tarefa").value });
    clique(); pintar();
  } catch (erro) { mostrarErro(erro); }
});
$("btn-pausar").addEventListener("click", async () => {
  try { estado = await chamar("/api/pausar", {}); pintar(); }
  catch (erro) { mostrarErro(erro); }
});
$("btn-pular").addEventListener("click", async () => {
  try { estado = await chamar("/api/pular", {}); sino(); atualizar(); }
  catch (erro) { mostrarErro(erro); }
});
$("btn-zerar").addEventListener("click", async () => {
  try { estado = await chamar("/api/reiniciar", {}); atualizar(); }
  catch (erro) { mostrarErro(erro); }
});
$("btn-config").addEventListener("click", async () => {
  try {
    estado = await chamar("/api/config", {
      focoMin: Number($("cfg-foco").value),
      pausaMin: Number($("cfg-pausa").value),
      pausaLongaMin: Number($("cfg-longa").value),
      ciclosAtePausaLonga: Number($("cfg-ciclos").value),
    });
    atualizar();
  } catch (erro) { mostrarErro(erro); }
});

desenharDisco();
atualizar();
setInterval(() => { if (!arrastando) atualizar(); }, 1000);
</script>
</body>
</html>
`;
}
