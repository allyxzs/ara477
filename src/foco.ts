// foco.ts — núcleo do ARA 477 Foco.
//
// Máquina de estados do Pomodoro (foco → pausa → foco … → pausa longa),
// estatísticas do dia e persistência local das sessões em JSON.
// Tudo função pura sobre valores imutáveis, exceto salvar/carregar,
// que são as únicas que tocam o disco. Nenhum dado sai da máquina.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type Fase = "foco" | "pausa" | "pausa-longa";

export interface Configuracao {
  focoMin: number;
  pausaMin: number;
  pausaLongaMin: number;
  ciclosAtePausaLonga: number;
}

export const CONFIG_PADRAO: Configuracao = {
  focoMin: 25,
  pausaMin: 5,
  pausaLongaMin: 15,
  ciclosAtePausaLonga: 4,
};

const LIMITES: Record<keyof Configuracao, [number, number]> = {
  focoMin: [1, 120],
  pausaMin: [1, 60],
  pausaLongaMin: [1, 90],
  ciclosAtePausaLonga: [2, 12],
};

/** Mescla com o padrão e valida: inteiros dentro dos limites, ou RangeError. */
export function validarConfig(parcial: Partial<Configuracao> = {}): Configuracao {
  const config: Configuracao = { ...CONFIG_PADRAO };
  for (const chave of Object.keys(LIMITES) as (keyof Configuracao)[]) {
    const valor = parcial[chave];
    if (valor === undefined) continue;
    const [min, max] = LIMITES[chave];
    if (!Number.isInteger(valor) || valor < min || valor > max) {
      throw new RangeError(`${chave} deve ser inteiro entre ${min} e ${max} (recebido: ${valor})`);
    }
    config[chave] = valor;
  }
  return config;
}

export function duracaoFaseSeg(config: Configuracao, fase: Fase): number {
  if (fase === "foco") return config.focoMin * 60;
  if (fase === "pausa") return config.pausaMin * 60;
  return config.pausaLongaMin * 60;
}

export function rotuloFase(fase: Fase): string {
  if (fase === "foco") return "Foco";
  if (fase === "pausa") return "Pausa";
  return "Pausa longa";
}

export interface Estado {
  fase: Fase;
  /** Ciclo atual dentro da rodada (1..ciclosAtePausaLonga). */
  ciclo: number;
  /** Focos concluídos desde o último reinício (não conta pulados). */
  focosConcluidos: number;
  rodando: boolean;
  restanteSeg: number;
  totalSeg: number;
  tarefa: string;
}

export function criarEstado(config: Configuracao = CONFIG_PADRAO, tarefa = ""): Estado {
  const total = duracaoFaseSeg(config, "foco");
  return {
    fase: "foco",
    ciclo: 1,
    focosConcluidos: 0,
    rodando: false,
    restanteSeg: total,
    totalSeg: total,
    tarefa: tarefa.trim(),
  };
}

/** Gira a corda: começa (ou retoma) a contagem da fase atual. */
export function iniciar(estado: Estado, tarefa?: string): Estado {
  return {
    ...estado,
    rodando: true,
    tarefa: tarefa === undefined ? estado.tarefa : tarefa.trim(),
    restanteSeg: estado.restanteSeg > 0 ? estado.restanteSeg : estado.totalSeg,
  };
}

export function pausar(estado: Estado): Estado {
  return { ...estado, rodando: false };
}

/**
 * Ajusta o mostrador giratório para N minutos (1..120) na fase atual.
 * Só faz sentido com o timer parado e ainda no início da fase.
 */
export function definirDuracao(estado: Estado, minutos: number): Estado {
  if (!Number.isInteger(minutos) || minutos < 1 || minutos > 120) {
    throw new RangeError(`minutos deve ser inteiro entre 1 e 120 (recebido: ${minutos})`);
  }
  if (estado.rodando) throw new Error("pause o timer antes de girar o mostrador");
  const seg = minutos * 60;
  return { ...estado, totalSeg: seg, restanteSeg: seg };
}

function proximaFase(estado: Estado, config: Configuracao, concluida: boolean): Estado {
  if (estado.fase === "foco") {
    const focos = estado.focosConcluidos + (concluida ? 1 : 0);
    const longa = concluida && focos % config.ciclosAtePausaLonga === 0;
    const fase: Fase = longa ? "pausa-longa" : "pausa";
    const total = duracaoFaseSeg(config, fase);
    return {
      ...estado,
      fase,
      focosConcluidos: focos,
      rodando: false,
      totalSeg: total,
      restanteSeg: total,
    };
  }
  const total = duracaoFaseSeg(config, "foco");
  return {
    ...estado,
    fase: "foco",
    ciclo: estado.fase === "pausa-longa" ? 1 : estado.ciclo + 1,
    rodando: false,
    totalSeg: total,
    restanteSeg: total,
  };
}

export interface ResultadoAvanco {
  estado: Estado;
  /** Fase que terminou neste avanço, ou null se ainda está contando. */
  concluida: Fase | null;
  /** Segundos efetivamente decorridos na fase que terminou (ou neste avanço). */
  decorridoSeg: number;
}

/**
 * Avança o relógio. Ao zerar, o sino toca: a fase é dada como concluída
 * e a máquina já arma a próxima (pausa, pausa longa a cada N focos, ou
 * o próximo foco), parada, esperando você girar a corda de novo.
 * Excesso de segundos além do zero não vaza para a fase seguinte.
 */
export function avancar(estado: Estado, config: Configuracao, segundos: number): ResultadoAvanco {
  if (!Number.isFinite(segundos) || segundos < 0) {
    throw new RangeError(`segundos deve ser número >= 0 (recebido: ${segundos})`);
  }
  const seg = Math.floor(segundos);
  if (!estado.rodando || seg === 0) {
    return { estado, concluida: null, decorridoSeg: 0 };
  }
  if (seg < estado.restanteSeg) {
    return {
      estado: { ...estado, restanteSeg: estado.restanteSeg - seg },
      concluida: null,
      decorridoSeg: seg,
    };
  }
  return {
    estado: proximaFase(estado, config, true),
    concluida: estado.fase,
    decorridoSeg: estado.totalSeg,
  };
}

/**
 * Pula a fase atual sem contar como concluída (foco pulado não entra
 * nas estatísticas de focos concluídos nem dispara a pausa longa).
 */
export function pular(estado: Estado, config: Configuracao): ResultadoAvanco {
  const decorrido = estado.totalSeg - estado.restanteSeg;
  return {
    estado: proximaFase(estado, config, false),
    concluida: estado.fase,
    decorridoSeg: decorrido,
  };
}

export function reiniciar(estado: Estado, config: Configuracao): Estado {
  return criarEstado(config, estado.tarefa);
}

/** 1500 -> "25:00"; 3661 -> "1:01:01". */
export function formatarTempo(segundos: number): string {
  const seg = Math.max(0, Math.floor(segundos));
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const base = `${mm}:${String(s).padStart(2, "0")}`;
  return h > 0 ? `${h}:${base}` : base;
}

// ---------------------------------------------------------------- sessões

export interface Sessao {
  id: string;
  tarefa: string;
  fase: Fase;
  /** ISO 8601 local com fuso, ex.: 2026-12-14T09:00:00-03:00 */
  inicio: string;
  fim: string;
  duracaoSeg: number;
  concluida: boolean;
  ciclo: number;
}

const FASES: Fase[] = ["foco", "pausa", "pausa-longa"];

export function validarSessao(bruta: unknown): Sessao {
  if (typeof bruta !== "object" || bruta === null) {
    throw new TypeError("sessão deve ser um objeto");
  }
  const s = bruta as Record<string, unknown>;
  const texto = (chave: string): string => {
    if (typeof s[chave] !== "string" || (s[chave] as string).length === 0) {
      throw new TypeError(`sessão.${chave} deve ser texto não vazio`);
    }
    return s[chave] as string;
  };
  const fase = texto("fase") as Fase;
  if (!FASES.includes(fase)) throw new TypeError(`sessão.fase inválida: ${fase}`);
  const inicio = texto("inicio");
  const fim = texto("fim");
  if (Number.isNaN(Date.parse(inicio))) throw new TypeError(`sessão.inicio inválido: ${inicio}`);
  if (Number.isNaN(Date.parse(fim))) throw new TypeError(`sessão.fim inválido: ${fim}`);
  if (!Number.isInteger(s.duracaoSeg) || (s.duracaoSeg as number) < 0) {
    throw new TypeError("sessão.duracaoSeg deve ser inteiro >= 0");
  }
  if (typeof s.concluida !== "boolean") throw new TypeError("sessão.concluida deve ser booleano");
  if (!Number.isInteger(s.ciclo) || (s.ciclo as number) < 1) {
    throw new TypeError("sessão.ciclo deve ser inteiro >= 1");
  }
  return {
    id: texto("id"),
    tarefa: typeof s.tarefa === "string" ? s.tarefa : "",
    fase,
    inicio,
    fim,
    duracaoSeg: s.duracaoSeg as number,
    concluida: s.concluida,
    ciclo: s.ciclo as number,
  };
}

export function serializarSessoes(sessoes: Sessao[]): string {
  return JSON.stringify({ versao: 1, sessoes }, null, 2) + "\n";
}

export function analisarSessoes(textoJson: string): Sessao[] {
  let dados: unknown;
  try {
    dados = JSON.parse(textoJson);
  } catch {
    throw new Error("arquivo de sessões não é JSON válido");
  }
  const lista = Array.isArray(dados)
    ? dados
    : (dados as Record<string, unknown>)?.sessoes;
  if (!Array.isArray(lista)) {
    throw new Error("arquivo de sessões deve conter uma lista 'sessoes'");
  }
  return lista.map(validarSessao);
}

/** Arquivo ausente = histórico vazio. Arquivo corrompido = erro claro. */
export function carregarSessoes(caminho: string): Sessao[] {
  if (!existsSync(caminho)) return [];
  return analisarSessoes(readFileSync(caminho, "utf-8"));
}

/** Escrita atômica: grava em temporário irmão e renomeia por cima. */
export function salvarSessoes(caminho: string, sessoes: Sessao[]): void {
  mkdirSync(dirname(caminho), { recursive: true });
  const temporario = `${caminho}.tmp-477`;
  writeFileSync(temporario, serializarSessoes(sessoes), "utf-8");
  renameSync(temporario, caminho);
}

// ------------------------------------------------------------ estatísticas

export interface Estatisticas {
  data: string;
  sessoes: number;
  focos: number;
  focosConcluidos: number;
  focosInterrompidos: number;
  /** Minutos só dos focos concluídos. */
  minutosFoco: number;
  /** Minutos de foco contando também os interrompidos. */
  minutosFocoTotal: number;
  pausas: number;
  pausasLongas: number;
  minutosPausa: number;
  /** Percentual de focos concluídos (1 casa), ou null sem nenhum foco. */
  taxaConclusao: number | null;
  tarefas: { tarefa: string; focosConcluidos: number; minutos: number }[];
  porHora: { hora: number; minutosFoco: number }[];
}

function minutos(segundos: number): number {
  return Math.round((segundos / 60) * 10) / 10;
}

export function validarData(data: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    throw new RangeError(`data deve ser AAAA-MM-DD (recebido: ${data})`);
  }
  const [ano, mes, dia] = data.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) {
    throw new RangeError(`data inexistente: ${data}`);
  }
  return data;
}

/**
 * Estatísticas das sessões que COMEÇARAM na data pedida (prefixo do ISO
 * local gravado), sem depender do fuso da máquina que lê.
 */
export function estatisticas(sessoes: Sessao[], data: string): Estatisticas {
  validarData(data);
  const doDia = sessoes.filter((s) => s.inicio.slice(0, 10) === data);
  const focos = doDia.filter((s) => s.fase === "foco");
  const focosOk = focos.filter((s) => s.concluida);
  const pausas = doDia.filter((s) => s.fase !== "foco");

  const porTarefa = new Map<string, { focosConcluidos: number; seg: number }>();
  for (const s of focos) {
    const nome = s.tarefa.trim() || "(sem tarefa)";
    const atual = porTarefa.get(nome) ?? { focosConcluidos: 0, seg: 0 };
    atual.seg += s.duracaoSeg;
    if (s.concluida) atual.focosConcluidos += 1;
    porTarefa.set(nome, atual);
  }
  const tarefas = [...porTarefa.entries()]
    .map(([tarefa, v]) => ({
      tarefa,
      focosConcluidos: v.focosConcluidos,
      minutos: minutos(v.seg),
    }))
    .sort((a, b) => b.minutos - a.minutos || a.tarefa.localeCompare(b.tarefa, "pt-BR"));

  const horas = new Map<number, number>();
  for (const s of focosOk) {
    const hora = Number(s.inicio.slice(11, 13));
    horas.set(hora, (horas.get(hora) ?? 0) + s.duracaoSeg);
  }
  const porHora = [...horas.entries()]
    .map(([hora, seg]) => ({ hora, minutosFoco: minutos(seg) }))
    .sort((a, b) => a.hora - b.hora);

  return {
    data,
    sessoes: doDia.length,
    focos: focos.length,
    focosConcluidos: focosOk.length,
    focosInterrompidos: focos.length - focosOk.length,
    minutosFoco: minutos(focosOk.reduce((t, s) => t + s.duracaoSeg, 0)),
    minutosFocoTotal: minutos(focos.reduce((t, s) => t + s.duracaoSeg, 0)),
    pausas: pausas.filter((s) => s.fase === "pausa").length,
    pausasLongas: pausas.filter((s) => s.fase === "pausa-longa").length,
    minutosPausa: minutos(pausas.reduce((t, s) => t + s.duracaoSeg, 0)),
    taxaConclusao:
      focos.length === 0 ? null : Math.round((focosOk.length / focos.length) * 1000) / 10,
    tarefas,
    porHora,
  };
}

/** Data local de hoje em AAAA-MM-DD (para a API; a demo nunca usa isto). */
export function hojeLocal(agora: Date = new Date()): string {
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}
