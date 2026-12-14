// exemplo.ts — a manhã fictícia da demo do ARA 477 Foco.
//
// Sessões embutidas com datas FIXAS (2026-12-14): a demo é determinística
// em qualquer máquina e dentro de clone git, sem depender do relógio nem
// do mtime do checkout. A mesma manhã está em exemplo/sessoes.json.

import {
  CONFIG_PADRAO,
  avancar,
  criarEstado,
  estatisticas,
  formatarTempo,
  iniciar,
  rotuloFase,
} from "./foco.ts";
import type { Estatisticas, Sessao } from "./foco.ts";

export const DATA_DEMO = "2026-12-14";

function sessao(
  id: string,
  tarefa: string,
  fase: Sessao["fase"],
  inicio: string,
  fim: string,
  duracaoSeg: number,
  concluida: boolean,
  ciclo: number,
): Sessao {
  return { id, tarefa, fase, inicio, fim, duracaoSeg, concluida, ciclo };
}

export const SESSOES_DEMO: Sessao[] = [
  sessao("demo-01", "Revisar capítulo 3", "foco", "2026-12-14T09:00:00-03:00", "2026-12-14T09:25:00-03:00", 1500, true, 1),
  sessao("demo-02", "", "pausa", "2026-12-14T09:25:00-03:00", "2026-12-14T09:30:00-03:00", 300, true, 1),
  sessao("demo-03", "Corrigir testes", "foco", "2026-12-14T09:30:00-03:00", "2026-12-14T09:55:00-03:00", 1500, true, 2),
  sessao("demo-04", "", "pausa", "2026-12-14T09:55:00-03:00", "2026-12-14T10:00:00-03:00", 300, true, 2),
  sessao("demo-05", "Corrigir testes", "foco", "2026-12-14T10:00:00-03:00", "2026-12-14T10:25:00-03:00", 1500, true, 3),
  sessao("demo-06", "", "pausa", "2026-12-14T10:25:00-03:00", "2026-12-14T10:30:00-03:00", 300, true, 3),
  sessao("demo-07", "Escrever README", "foco", "2026-12-14T10:30:00-03:00", "2026-12-14T10:55:00-03:00", 1500, true, 4),
  sessao("demo-08", "", "pausa-longa", "2026-12-14T10:55:00-03:00", "2026-12-14T11:10:00-03:00", 900, true, 4),
  sessao("demo-09", "Escrever README", "foco", "2026-12-14T11:10:00-03:00", "2026-12-14T11:35:00-03:00", 1500, true, 1),
  sessao("demo-10", "", "pausa", "2026-12-14T11:35:00-03:00", "2026-12-14T11:40:00-03:00", 300, true, 1),
  sessao("demo-11", "Planejar semana", "foco", "2026-12-14T11:40:00-03:00", "2026-12-14T11:55:00-03:00", 900, false, 2),
];

export interface Demo {
  data: string;
  estatisticas: Estatisticas;
  simulacao: string[];
}

/**
 * Roda a máquina de estados por uma rodada completa (4 focos) e anota
 * cada sino: é a prova viva de foco → pausa → … → pausa longa → ciclo 1.
 */
export function simularRodada(): string[] {
  const linhas: string[] = [];
  let estado = criarEstado(CONFIG_PADRAO, "Escrever README");
  for (let passo = 0; passo < 9; passo++) {
    const faseAntes = estado.fase;
    const cicloAntes = estado.ciclo;
    const total = estado.totalSeg;
    estado = iniciar(estado);
    const resultado = avancar(estado, CONFIG_PADRAO, total);
    estado = resultado.estado;
    linhas.push(
      `${rotuloFase(faseAntes)} ${formatarTempo(total)} (ciclo ${cicloAntes}) → sino! ` +
        `próxima: ${rotuloFase(estado.fase)} ${formatarTempo(estado.totalSeg)} ` +
        `(ciclo ${estado.ciclo}, focos concluídos: ${estado.focosConcluidos})`,
    );
  }
  return linhas;
}

export function montarDemo(): Demo {
  return {
    data: DATA_DEMO,
    estatisticas: estatisticas(SESSOES_DEMO, DATA_DEMO),
    simulacao: simularRodada(),
  };
}

export function formatarDemo(demo: Demo): string {
  const e = demo.estatisticas;
  const linhas: string[] = [
    "ARA 477 · Foco — demo (manhã fictícia de 2026-12-14)",
    "Gire a corda, foque até o sino.",
    "",
    "A máquina de estados, uma rodada inteira:",
    ...demo.simulacao.map((l) => `  ${l}`),
    "",
    `Estatísticas de ${e.data} (${e.sessoes} sessões registradas):`,
    `  focos concluídos: ${e.focosConcluidos} de ${e.focos} (${e.taxaConclusao}% de conclusão, ${e.focosInterrompidos} interrompido)`,
    `  minutos de foco: ${e.minutosFoco} concluídos, ${e.minutosFocoTotal} contando o interrompido`,
    `  pausas: ${e.pausas} curtas + ${e.pausasLongas} longa = ${e.minutosPausa} minutos`,
    "  por tarefa:",
    ...e.tarefas.map(
      (t) => `    ${t.tarefa}: ${t.minutos} min em ${t.focosConcluidos} foco(s) concluído(s)`,
    ),
    "  foco concluído por hora:",
    ...e.porHora.map((h) => `    ${String(h.hora).padStart(2, "0")}h: ${h.minutosFoco} min`),
  ];
  return linhas.join("\n") + "\n";
}
