// main.ts — CLI do ARA 477 Foco.
//
//   bin/ara477 demo [--json]    manhã fictícia determinística + rodada simulada
//   bin/ara477 serve [porta]    timer mecânico web em 127.0.0.1:4770
//   bin/ara477 grafico          imprime assets/grafico.svg no stdout
//   bin/ara477 historico [--data AAAA-MM-DD] [--arquivo caminho]
//   bin/ara477 help             esta ajuda
//
// Tudo local: as sessões ficam num JSON no seu disco e nada é enviado
// para nuvem nenhuma.

import { pathToFileURL } from "node:url";
import { formatarDemo, montarDemo } from "./exemplo.ts";
import { carregarSessoes, estatisticas, hojeLocal } from "./foco.ts";
import { gerarGrafico } from "./grafico.ts";
import { ARQUIVO_PADRAO, PORTA_PADRAO, servir } from "./servidor.ts";

export const VERSAO = "1.0.0";

const AJUDA = `ARA 477 · Foco ${VERSAO}
Gire a corda, foque até o sino.

Pomodoro local com cara de timer mecânico de cozinha (TypeScript no
Node 22+, zero dependências): ciclos de foco, pausas curtas, pausa
longa a cada 4 focos, registro de sessões e estatísticas do dia.
O mostrador gira de verdade e o sino toca no fim de cada fase.
Nada sai da máquina: as sessões ficam num JSON no seu disco.

Uso:
  bin/ara477 demo              manhã fictícia + rodada simulada
  bin/ara477 demo --json       a mesma demo em JSON
  bin/ara477 serve [porta]     timer web em 127.0.0.1:${PORTA_PADRAO}
  bin/ara477 grafico           imprime assets/grafico.svg no stdout
  bin/ara477 historico [--data AAAA-MM-DD] [--arquivo caminho]
                               estatísticas do dia a partir do arquivo
                               local (padrão: ${ARQUIVO_PADRAO},
                               ou a variável ARA477_ARQUIVO)
  bin/ara477 help              esta ajuda
  bin/ara477 --version         versão
`;

function historico(args: string[]): number {
  let data = hojeLocal();
  let arquivo = process.env.ARA477_ARQUIVO ?? ARQUIVO_PADRAO;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--data" && args[i + 1]) data = args[++i];
    else if (args[i] === "--arquivo" && args[i + 1]) arquivo = args[++i];
    else {
      console.error(`opção desconhecida: ${args[i]}`);
      return 2;
    }
  }
  try {
    const e = estatisticas(carregarSessoes(arquivo), data);
    console.log(`Foco em ${e.data} (${arquivo})`);
    console.log(
      `  ${e.focosConcluidos} de ${e.focos} focos concluídos` +
        (e.taxaConclusao === null ? "" : ` (${e.taxaConclusao}%)`) +
        ` · ${e.minutosFoco} min de foco · ${e.pausas} pausas curtas + ${e.pausasLongas} longa (${e.minutosPausa} min)`,
    );
    for (const t of e.tarefas) {
      console.log(`  ${t.tarefa}: ${t.minutos} min em ${t.focosConcluidos} foco(s) concluído(s)`);
    }
    if (e.sessoes === 0) console.log("  nenhuma sessão nesse dia — gire a corda com: bin/ara477 serve");
    return 0;
  } catch (erro) {
    console.error(`erro: ${(erro as Error).message}`);
    return 1;
  }
}

export function main(argv: string[]): number {
  const [comando, ...resto] = argv;
  switch (comando) {
    case undefined:
    case "help":
    case "--help":
    case "-h":
      console.log(AJUDA);
      return 0;
    case "--version":
    case "-v":
    case "versao":
      console.log(`ara477-foco ${VERSAO}`);
      return 0;
    case "demo": {
      const demo = montarDemo();
      if (resto.includes("--json")) {
        console.log(JSON.stringify(demo, null, 2));
      } else if (resto.length === 0) {
        process.stdout.write(formatarDemo(demo));
      } else {
        console.error(`opção desconhecida: ${resto[0]}`);
        return 2;
      }
      return 0;
    }
    case "grafico":
      process.stdout.write(gerarGrafico());
      return 0;
    case "historico":
      return historico(resto);
    case "serve": {
      const porta = resto[0] === undefined ? PORTA_PADRAO : Number(resto[0]);
      if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
        console.error(`porta inválida: ${resto[0]} (use 1..65535)`);
        return 2;
      }
      servir(porta);
      return 0;
    }
    default:
      console.error(`comando desconhecido: ${comando}\n\n${AJUDA}`);
      return 2;
  }
}

const executadoDireto =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (executadoDireto) {
  process.exitCode = main(process.argv.slice(2));
}
