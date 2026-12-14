// servidor.ts — a bancada web do ARA 477 Foco, só em 127.0.0.1:4770.
//
// API JSON:
//   GET  /                    a página do timer mecânico
//   GET  /api/estado          fase, ciclo, restante, config
//   GET  /api/sessoes         histórico gravado no disco local
//   GET  /api/estatisticas?data=AAAA-MM-DD
//   POST /api/iniciar         {tarefa?, minutos?, apenasAcertar?}
//   POST /api/pausar          segura o mostrador
//   POST /api/pular           pula a fase (registra parcial, se houve)
//   POST /api/reiniciar       volta ao ciclo 1
//   POST /api/config          {focoMin, pausaMin, pausaLongaMin, ciclosAtePausaLonga}
//   POST /api/avancar         {segundos} — adianta o relógio (testes/pressa)
// Erros: 400 corpo/config/data inválidos, 404 rota desconhecida,
// 405 método errado numa rota conhecida.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  CONFIG_PADRAO,
  avancar,
  carregarSessoes,
  criarEstado,
  definirDuracao,
  estatisticas,
  formatarTempo,
  hojeLocal,
  iniciar,
  pausar,
  pular,
  reiniciar,
  salvarSessoes,
  validarConfig,
} from "./foco.ts";
import type { Configuracao, Estado, Sessao } from "./foco.ts";
import { paginaHtml } from "./pagina.ts";

export const PORTA_PADRAO = 4770;
export const ARQUIVO_PADRAO = join(homedir(), ".ara477-foco.json");

export interface OpcoesServidor {
  arquivo?: string;
  /** 0 desliga o relógio interno (testes usam /api/avancar). */
  intervaloMs?: number;
  config?: Partial<Configuracao>;
}

function isoLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  const fusoMin = -d.getTimezoneOffset();
  const sinal = fusoMin >= 0 ? "+" : "-";
  const abs = Math.abs(fusoMin);
  return (
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` +
    `T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` +
    `${sinal}${p(Math.floor(abs / 60))}:${p(abs % 60)}`
  );
}

export function criarServidor(opcoes: OpcoesServidor = {}): Server {
  const arquivo = opcoes.arquivo ?? process.env.ARA477_ARQUIVO ?? ARQUIVO_PADRAO;
  let config = validarConfig(opcoes.config ?? {});
  let estado: Estado = criarEstado(config);
  let sessoes: Sessao[] = carregarSessoes(arquivo);
  let inicioFase: Date | null = null;
  let sequencia = sessoes.length;

  function registrar(fase: Sessao["fase"], ciclo: number, duracaoSeg: number, concluida: boolean): void {
    if (duracaoSeg <= 0) return;
    const fim = new Date();
    const inicio = inicioFase ?? new Date(fim.getTime() - duracaoSeg * 1000);
    sequencia += 1;
    sessoes = [
      ...sessoes,
      {
        id: `s${sequencia}-${fim.getTime()}`,
        tarefa: fase === "foco" ? estado.tarefa : "",
        fase,
        inicio: isoLocal(inicio),
        fim: isoLocal(fim),
        duracaoSeg,
        concluida,
        ciclo,
      },
    ];
    salvarSessoes(arquivo, sessoes);
  }

  function avancarInterno(segundos: number): void {
    const antes = estado;
    const resultado = avancar(estado, config, segundos);
    estado = resultado.estado;
    if (resultado.concluida !== null) {
      registrar(resultado.concluida, antes.ciclo, resultado.decorridoSeg, true);
      inicioFase = null;
    }
  }

  const intervaloMs = opcoes.intervaloMs ?? 1000;
  let relogio: ReturnType<typeof setInterval> | null = null;

  function estadoPublico(): Record<string, unknown> {
    return {
      ...estado,
      config,
      tempoFormatado: formatarTempo(estado.restanteSeg),
      progresso:
        estado.totalSeg === 0 ? 0 : (estado.totalSeg - estado.restanteSeg) / estado.totalSeg,
    };
  }

  function responderJson(res: ServerResponse, status: number, dados: unknown): void {
    const corpo = JSON.stringify(dados);
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(corpo);
  }

  function lerCorpo(req: IncomingMessage): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
      const pedacos: Buffer[] = [];
      let tamanho = 0;
      req.on("data", (pedaco: Buffer) => {
        tamanho += pedaco.length;
        if (tamanho > 64 * 1024) {
          reject(new Error("corpo grande demais (limite 64 KB)"));
          req.destroy();
          return;
        }
        pedacos.push(pedaco);
      });
      req.on("end", () => {
        const texto = Buffer.concat(pedacos).toString("utf-8").trim();
        if (texto === "") return resolve({});
        try {
          const dados = JSON.parse(texto) as unknown;
          if (typeof dados !== "object" || dados === null || Array.isArray(dados)) {
            return reject(new Error("corpo deve ser um objeto JSON"));
          }
          resolve(dados as Record<string, unknown>);
        } catch {
          reject(new Error("corpo não é JSON válido"));
        }
      });
      req.on("error", reject);
    });
  }

  const ROTAS: Record<string, string[]> = {
    "/": ["GET"],
    "/api/estado": ["GET"],
    "/api/sessoes": ["GET"],
    "/api/estatisticas": ["GET"],
    "/api/iniciar": ["POST"],
    "/api/pausar": ["POST"],
    "/api/pular": ["POST"],
    "/api/reiniciar": ["POST"],
    "/api/config": ["POST"],
    "/api/avancar": ["POST"],
  };

  const servidor = createServer((req, res) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? "/", "http://127.0.0.1");
        const caminho = url.pathname;
        const metodos = ROTAS[caminho];
        if (!metodos) {
          return responderJson(res, 404, { erro: `rota desconhecida: ${caminho}` });
        }
        if (!metodos.includes(req.method ?? "")) {
          res.setHeader("Allow", metodos.join(", "));
          return responderJson(res, 405, {
            erro: `método ${req.method} não permitido em ${caminho} (use ${metodos.join(" ou ")})`,
          });
        }

        if (caminho === "/") {
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          });
          return res.end(paginaHtml());
        }
        if (caminho === "/api/estado") return responderJson(res, 200, estadoPublico());
        if (caminho === "/api/sessoes") return responderJson(res, 200, { sessoes });
        if (caminho === "/api/estatisticas") {
          const data = url.searchParams.get("data") ?? hojeLocal();
          try {
            return responderJson(res, 200, estatisticas(sessoes, data));
          } catch (erro) {
            return responderJson(res, 400, { erro: (erro as Error).message });
          }
        }

        let corpo: Record<string, unknown>;
        try {
          corpo = await lerCorpo(req);
        } catch (erro) {
          return responderJson(res, 400, { erro: (erro as Error).message });
        }

        if (caminho === "/api/iniciar") {
          try {
            if (corpo.minutos !== undefined) {
              estado = definirDuracao(estado, corpo.minutos as number);
              inicioFase = null;
            }
            const tarefa =
              typeof corpo.tarefa === "string" ? corpo.tarefa.slice(0, 120) : undefined;
            if (corpo.apenasAcertar === true) {
              if (tarefa !== undefined) estado = { ...estado, tarefa: tarefa.trim() };
              return responderJson(res, 200, estadoPublico());
            }
            if (inicioFase === null) inicioFase = new Date();
            estado = iniciar(estado, tarefa);
            return responderJson(res, 200, estadoPublico());
          } catch (erro) {
            return responderJson(res, 400, { erro: (erro as Error).message });
          }
        }
        if (caminho === "/api/pausar") {
          estado = pausar(estado);
          return responderJson(res, 200, estadoPublico());
        }
        if (caminho === "/api/pular") {
          const antes = estado;
          const resultado = pular(estado, config);
          estado = resultado.estado;
          registrar(resultado.concluida as Sessao["fase"], antes.ciclo, resultado.decorridoSeg, false);
          inicioFase = null;
          return responderJson(res, 200, estadoPublico());
        }
        if (caminho === "/api/reiniciar") {
          estado = reiniciar(estado, config);
          inicioFase = null;
          return responderJson(res, 200, estadoPublico());
        }
        if (caminho === "/api/config") {
          if (estado.rodando) {
            return responderJson(res, 400, {
              erro: "segure o timer (pause) antes de mudar a receita",
            });
          }
          try {
            config = validarConfig({ ...config, ...(corpo as Partial<Configuracao>) });
          } catch (erro) {
            return responderJson(res, 400, { erro: (erro as Error).message });
          }
          // Parado no início da fase: o mostrador já reflete o tempo novo.
          if (estado.restanteSeg === estado.totalSeg) {
            const fresco = criarEstado(config, estado.tarefa);
            estado = {
              ...estado,
              totalSeg:
                estado.fase === "foco"
                  ? fresco.totalSeg
                  : estado.fase === "pausa"
                    ? config.pausaMin * 60
                    : config.pausaLongaMin * 60,
            };
            estado = { ...estado, restanteSeg: estado.totalSeg };
            inicioFase = null;
          }
          return responderJson(res, 200, estadoPublico());
        }
        if (caminho === "/api/avancar") {
          const segundos = corpo.segundos;
          if (!Number.isInteger(segundos) || (segundos as number) < 1 || (segundos as number) > 7200) {
            return responderJson(res, 400, {
              erro: "segundos deve ser inteiro entre 1 e 7200",
            });
          }
          if (!estado.rodando) {
            return responderJson(res, 400, { erro: "o timer está parado; gire a corda antes" });
          }
          avancarInterno(segundos as number);
          return responderJson(res, 200, estadoPublico());
        }
        return responderJson(res, 404, { erro: `rota desconhecida: ${caminho}` });
      } catch (erro) {
        return responderJson(res, 400, { erro: (erro as Error).message });
      }
    })();
  });

  servidor.on("listening", () => {
    if (intervaloMs > 0 && relogio === null) {
      relogio = setInterval(() => {
        if (estado.rodando) avancarInterno(1);
      }, intervaloMs);
      relogio.unref();
    }
  });
  servidor.on("close", () => {
    if (relogio !== null) clearInterval(relogio);
    relogio = null;
  });

  return servidor;
}

export function servir(porta: number = PORTA_PADRAO, opcoes: OpcoesServidor = {}): Server {
  const servidor = criarServidor(opcoes);
  servidor.listen(porta, "127.0.0.1", () => {
    const arquivo = opcoes.arquivo ?? process.env.ARA477_ARQUIVO ?? ARQUIVO_PADRAO;
    console.log(`ARA 477 · Foco na bancada: http://127.0.0.1:${porta}`);
    console.log(`Sessões gravadas localmente em ${arquivo} (nada sai da máquina).`);
    console.log("Ctrl+C para guardar o timer na gaveta.");
  });
  return servidor;
}

export { CONFIG_PADRAO };
