// grafico.ts — SVG determinístico do ARA 477 Foco (820×460).
//
// O timer mecânico à esquerda (mostrador com a cunha vermelha dos
// 25 minutos) e as barras de minutos por tarefa da manhã da demo à
// direita. Gerado só a partir das sessões embutidas: byte a byte igual
// em qualquer máquina, conferido em teste e no CI.

import { montarDemo } from "./exemplo.ts";

function escapar(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function numero(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
}

/** Ponto no mostrador: 0 min no topo, sentido horário, 60 min a volta. */
function ponto(cx: number, cy: number, r: number, minutos: number): [number, number] {
  const ang = (minutos / 60) * Math.PI * 2 - Math.PI / 2;
  return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
}

function f(n: number): string {
  return n.toFixed(2);
}

export function gerarGrafico(): string {
  const demo = montarDemo();
  const e = demo.estatisticas;
  const cx = 205;
  const cy = 262;
  const r = 128;

  // Cunha vermelha dos 25 min de foco (0 -> 25 no mostrador).
  const [x1, y1] = ponto(cx, cy, r - 18, 0);
  const [x2, y2] = ponto(cx, cy, r - 18, 25);
  const cunha =
    `M ${cx} ${cy} L ${f(x1)} ${f(y1)} ` +
    `A ${r - 18} ${r - 18} 0 0 1 ${f(x2)} ${f(y2)} Z`;

  const marcas: string[] = [];
  for (let min = 0; min < 60; min += 5) {
    const [mx1, my1] = ponto(cx, cy, r - 6, min);
    const [mx2, my2] = ponto(cx, cy, r - 20, min);
    marcas.push(
      `    <line x1="${f(mx1)}" y1="${f(my1)}" x2="${f(mx2)}" y2="${f(my2)}" class="marca"/>`,
    );
    const [tx, ty] = ponto(cx, cy, r - 40, min);
    marcas.push(
      `    <text x="${f(tx)}" y="${f(ty + 6)}" class="numero" text-anchor="middle">${min}</text>`,
    );
  }

  const maior = Math.max(...e.tarefas.map((t) => t.minutos));
  const barras = e.tarefas
    .map((t, i) => {
      const y = 176 + i * 62;
      const largura = Math.round((t.minutos / maior) * 270);
      const cor = t.focosConcluidos === 0 ? "#b8a888" : "#c0392b";
      return [
        `    <text x="428" y="${y}" class="rotulo">${escapar(t.tarefa)}</text>`,
        `    <rect x="428" y="${y + 8}" width="${largura}" height="20" rx="4" fill="${cor}"/>`,
        `    <text x="${436 + largura}" y="${y + 23}" class="valor">${numero(t.minutos)} min · ${t.focosConcluidos} foco(s)</text>`,
      ].join("\n");
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="460" viewBox="0 0 820 460" role="img" aria-label="ARA 477 Foco: timer mecânico e ${e.minutosFoco} minutos de foco concluídos em ${e.focosConcluidos} focos na manhã da demo">
  <defs>
    <pattern id="azulejo" width="54" height="54" patternUnits="userSpaceOnUse">
      <rect width="54" height="54" fill="#e9f0ea"/>
      <rect x="1" y="1" width="52" height="52" fill="#f4f8f3"/>
      <circle cx="27" cy="27" r="3" fill="#cfe0d2"/>
    </pattern>
    <radialGradient id="esmalte" cx="0.38" cy="0.32" r="0.9">
      <stop offset="0" stop-color="#fdf6e3"/>
      <stop offset="0.75" stop-color="#f3e5c3"/>
      <stop offset="1" stop-color="#e2cfa3"/>
    </radialGradient>
  </defs>
  <style>
    .titulo { font: 700 30px Georgia, 'Times New Roman', serif; fill: #33302a; }
    .subtitulo { font: 16px Georgia, serif; fill: #6b6250; }
    .rotulo { font: 600 15px Georgia, serif; fill: #33302a; }
    .valor { font: 14px Georgia, serif; fill: #6b6250; }
    .numero { font: 700 17px Georgia, serif; fill: #33302a; }
    .marca { stroke: #33302a; stroke-width: 3; stroke-linecap: round; }
    .rodape { font: 14px Georgia, serif; fill: #fdf6e3; }
  </style>
  <rect width="820" height="386" fill="url(#azulejo)"/>
  <rect y="386" width="820" height="74" fill="#8a613c"/>
  <rect y="386" width="820" height="8" fill="#a67c52"/>
  <text x="36" y="52" class="titulo">ARA 477 · Foco</text>
  <text x="38" y="80" class="subtitulo">Gire a corda, foque até o sino — a manhã de ${e.data}</text>
  <ellipse cx="${cx}" cy="${cy + r + 26}" rx="120" ry="14" fill="#00000022"/>
  <path d="M ${cx - 70} ${cy + r - 6} l -16 34 h 40 l 8 -30 Z" fill="#7a4a2b"/>
  <path d="M ${cx + 70} ${cy + r - 6} l 16 34 h -40 l -8 -30 Z" fill="#7a4a2b"/>
  <circle cx="${cx}" cy="${cy}" r="${r + 14}" fill="#c0392b"/>
  <circle cx="${cx}" cy="${cy}" r="${r + 14}" fill="none" stroke="#922b21" stroke-width="4"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#esmalte)" stroke="#b8a888" stroke-width="2"/>
  <path d="${cunha}" fill="#e74c3c" opacity="0.82"/>
${marcas.join("\n")}
  <polygon points="${cx - 11},${cy - r - 26} ${cx + 11},${cy - r - 26} ${cx},${cy - r - 4}" fill="#33302a"/>
  <circle cx="${cx}" cy="${cy}" r="26" fill="#c0392b" stroke="#922b21" stroke-width="3"/>
  <circle cx="${cx}" cy="${cy}" r="9" fill="#fdf6e3"/>
  <text x="${cx}" y="${cy + 58}" class="rotulo" text-anchor="middle">25:00 de foco</text>
  <text x="428" y="140" class="rotulo">Minutos por tarefa</text>
${barras}
  <text x="410" y="428" class="rodape" text-anchor="middle">${e.focosConcluidos} de ${e.focos} focos concluídos · ${numero(e.minutosFoco)} min de foco · ${e.pausas} pausas curtas + ${e.pausasLongas} longa (${numero(e.minutosPausa)} min) · ${numero(e.taxaConclusao ?? 0)}% de conclusão</text>
</svg>
`;
}
