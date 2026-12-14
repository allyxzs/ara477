import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  CONFIG_PADRAO,
  analisarSessoes,
  avancar,
  carregarSessoes,
  criarEstado,
  definirDuracao,
  estatisticas,
  formatarTempo,
  iniciar,
  pausar,
  pular,
  reiniciar,
  salvarSessoes,
  serializarSessoes,
  validarConfig,
  validarSessao,
} from "../src/foco.ts";
import { DATA_DEMO, SESSOES_DEMO, montarDemo, simularRodada } from "../src/exemplo.ts";

test("config padrão é o Pomodoro clássico 25/5/15 a cada 4", () => {
  assert.deepEqual(CONFIG_PADRAO, {
    focoMin: 25,
    pausaMin: 5,
    pausaLongaMin: 15,
    ciclosAtePausaLonga: 4,
  });
  assert.deepEqual(validarConfig({ focoMin: 50 }), { ...CONFIG_PADRAO, focoMin: 50 });
});

test("config fora dos limites é recusada com RangeError", () => {
  assert.throws(() => validarConfig({ focoMin: 0 }), RangeError);
  assert.throws(() => validarConfig({ focoMin: 121 }), RangeError);
  assert.throws(() => validarConfig({ pausaMin: 2.5 }), RangeError);
  assert.throws(() => validarConfig({ ciclosAtePausaLonga: 1 }), RangeError);
});

test("estado inicial: foco de 25:00 parado no ciclo 1", () => {
  const e = criarEstado();
  assert.equal(e.fase, "foco");
  assert.equal(e.ciclo, 1);
  assert.equal(e.rodando, false);
  assert.equal(e.restanteSeg, 1500);
  assert.equal(e.totalSeg, 1500);
});

test("parado, o relógio não anda; girando, anda", () => {
  const parado = avancar(criarEstado(), CONFIG_PADRAO, 60);
  assert.equal(parado.estado.restanteSeg, 1500);
  assert.equal(parado.concluida, null);
  const girando = avancar(iniciar(criarEstado(), "Estudar"), CONFIG_PADRAO, 60);
  assert.equal(girando.estado.restanteSeg, 1440);
  assert.equal(girando.estado.tarefa, "Estudar");
  assert.equal(girando.decorridoSeg, 60);
});

test("pausar segura o mostrador e iniciar retoma de onde parou", () => {
  let e = iniciar(criarEstado());
  e = avancar(e, CONFIG_PADRAO, 300).estado;
  e = pausar(e);
  e = avancar(e, CONFIG_PADRAO, 300).estado;
  assert.equal(e.restanteSeg, 1200);
  e = iniciar(e);
  e = avancar(e, CONFIG_PADRAO, 200).estado;
  assert.equal(e.restanteSeg, 1000);
});

test("foco que zera toca o sino e arma a pausa de 5:00 parada", () => {
  const r = avancar(iniciar(criarEstado()), CONFIG_PADRAO, 1500);
  assert.equal(r.concluida, "foco");
  assert.equal(r.decorridoSeg, 1500);
  assert.equal(r.estado.fase, "pausa");
  assert.equal(r.estado.restanteSeg, 300);
  assert.equal(r.estado.rodando, false);
  assert.equal(r.estado.focosConcluidos, 1);
  assert.equal(r.estado.ciclo, 1);
});

test("excesso de segundos não vaza para a fase seguinte", () => {
  const r = avancar(iniciar(criarEstado()), CONFIG_PADRAO, 99999);
  assert.equal(r.estado.fase, "pausa");
  assert.equal(r.estado.restanteSeg, 300);
});

test("pausa que zera arma o próximo foco no ciclo 2", () => {
  let e = avancar(iniciar(criarEstado()), CONFIG_PADRAO, 1500).estado;
  const r = avancar(iniciar(e), CONFIG_PADRAO, 300);
  assert.equal(r.concluida, "pausa");
  assert.equal(r.estado.fase, "foco");
  assert.equal(r.estado.ciclo, 2);
  assert.equal(r.estado.restanteSeg, 1500);
});

test("quarto foco concluído dispara a pausa longa de 15:00", () => {
  let e = criarEstado();
  const fases: string[] = [];
  for (let i = 0; i < 8; i++) {
    const r = avancar(iniciar(e), CONFIG_PADRAO, e.totalSeg);
    fases.push(`${r.concluida}->${r.estado.fase}`);
    e = r.estado;
  }
  assert.deepEqual(fases, [
    "foco->pausa",
    "pausa->foco",
    "foco->pausa",
    "pausa->foco",
    "foco->pausa",
    "pausa->foco",
    "foco->pausa-longa",
    "pausa-longa->foco",
  ]);
  assert.equal(e.ciclo, 1, "depois da pausa longa a rodada recomeça");
  assert.equal(e.focosConcluidos, 4);
});

test("pular foco não conta como concluído nem dispara pausa longa", () => {
  let e = criarEstado();
  // Três focos concluídos (com pausas), quarto pulado no meio.
  for (let i = 0; i < 6; i++) {
    e = avancar(iniciar(e), CONFIG_PADRAO, e.totalSeg).estado;
  }
  assert.equal(e.fase, "foco");
  assert.equal(e.ciclo, 4);
  e = avancar(iniciar(e), CONFIG_PADRAO, 600).estado;
  const r = pular(e, CONFIG_PADRAO);
  assert.equal(r.decorridoSeg, 600);
  assert.equal(r.estado.fase, "pausa");
  assert.equal(r.estado.focosConcluidos, 3);
});

test("reiniciar volta ao ciclo 1 mantendo a tarefa", () => {
  let e = avancar(iniciar(criarEstado(CONFIG_PADRAO, "Ler")), CONFIG_PADRAO, 1500).estado;
  e = reiniciar(e, CONFIG_PADRAO);
  assert.equal(e.fase, "foco");
  assert.equal(e.ciclo, 1);
  assert.equal(e.focosConcluidos, 0);
  assert.equal(e.tarefa, "Ler");
});

test("definirDuracao gira o mostrador; rodando ou fora da faixa, recusa", () => {
  const e = definirDuracao(criarEstado(), 45);
  assert.equal(e.totalSeg, 2700);
  assert.equal(e.restanteSeg, 2700);
  assert.throws(() => definirDuracao(criarEstado(), 0), RangeError);
  assert.throws(() => definirDuracao(criarEstado(), 121), RangeError);
  assert.throws(() => definirDuracao(iniciar(criarEstado()), 10), /pause/);
});

test("formatarTempo: mm:ss e h:mm:ss", () => {
  assert.equal(formatarTempo(1500), "25:00");
  assert.equal(formatarTempo(61), "1:01");
  assert.equal(formatarTempo(0), "0:00");
  assert.equal(formatarTempo(3661), "1:01:01");
});

test("estatísticas da manhã da demo batem com os valores-âncora", () => {
  const e = estatisticas(SESSOES_DEMO, DATA_DEMO);
  assert.equal(e.sessoes, 11);
  assert.equal(e.focos, 6);
  assert.equal(e.focosConcluidos, 5);
  assert.equal(e.focosInterrompidos, 1);
  assert.equal(e.minutosFoco, 125);
  assert.equal(e.minutosFocoTotal, 140);
  assert.equal(e.pausas, 4);
  assert.equal(e.pausasLongas, 1);
  assert.equal(e.minutosPausa, 35);
  assert.equal(e.taxaConclusao, 83.3);
});

test("estatísticas por tarefa e por hora da demo", () => {
  const e = estatisticas(SESSOES_DEMO, DATA_DEMO);
  assert.deepEqual(e.tarefas, [
    { tarefa: "Corrigir testes", focosConcluidos: 2, minutos: 50 },
    { tarefa: "Escrever README", focosConcluidos: 2, minutos: 50 },
    { tarefa: "Revisar capítulo 3", focosConcluidos: 1, minutos: 25 },
    { tarefa: "Planejar semana", focosConcluidos: 0, minutos: 15 },
  ]);
  assert.deepEqual(e.porHora, [
    { hora: 9, minutosFoco: 50 },
    { hora: 10, minutosFoco: 50 },
    { hora: 11, minutosFoco: 25 },
  ]);
});

test("dia sem sessões: zeros e taxa nula; data inválida é recusada", () => {
  const e = estatisticas(SESSOES_DEMO, "2026-12-15");
  assert.equal(e.sessoes, 0);
  assert.equal(e.taxaConclusao, null);
  assert.deepEqual(e.tarefas, []);
  assert.throws(() => estatisticas([], "14/12/2026"), RangeError);
  assert.throws(() => estatisticas([], "2026-02-30"), RangeError);
});

test("simulação da rodada tem 9 sinos e termina no ciclo 1", () => {
  const linhas = simularRodada();
  assert.equal(linhas.length, 9);
  assert.match(linhas[0], /^Foco 25:00 \(ciclo 1\) → sino! próxima: Pausa 5:00/);
  assert.match(linhas[6], /próxima: Pausa longa 15:00 \(ciclo 4, focos concluídos: 4\)/);
  assert.match(linhas[8], /^Foco 25:00 \(ciclo 1\)/);
  assert.equal(montarDemo().data, "2026-12-14");
});

test("validarSessao aceita a demo e recusa lixo", () => {
  assert.equal(validarSessao(SESSOES_DEMO[0]).id, "demo-01");
  assert.throws(() => validarSessao(null), TypeError);
  assert.throws(() => validarSessao({ ...SESSOES_DEMO[0], fase: "soneca" }), TypeError);
  assert.throws(() => validarSessao({ ...SESSOES_DEMO[0], duracaoSeg: -5 }), TypeError);
  assert.throws(() => validarSessao({ ...SESSOES_DEMO[0], inicio: "ontem" }), TypeError);
});

test("persistência: salvar e carregar devolve as mesmas sessões", () => {
  const pasta = mkdtempSync(join(tmpdir(), "ara477-teste-"));
  try {
    const arquivo = join(pasta, "sub", "sessoes.json");
    salvarSessoes(arquivo, SESSOES_DEMO);
    assert.deepEqual(carregarSessoes(arquivo), SESSOES_DEMO);
    assert.deepEqual(analisarSessoes(serializarSessoes(SESSOES_DEMO)), SESSOES_DEMO);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("arquivo ausente é histórico vazio; corrompido é erro claro", () => {
  const pasta = mkdtempSync(join(tmpdir(), "ara477-teste-"));
  try {
    assert.deepEqual(carregarSessoes(join(pasta, "nao-existe.json")), []);
    const quebrado = join(pasta, "quebrado.json");
    writeFileSync(quebrado, "{isto não é json", "utf-8");
    assert.throws(() => carregarSessoes(quebrado), /JSON válido/);
    writeFileSync(quebrado, '{"outra": "coisa"}', "utf-8");
    assert.throws(() => carregarSessoes(quebrado), /lista 'sessoes'/);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});
