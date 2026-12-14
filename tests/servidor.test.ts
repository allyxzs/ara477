import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { carregarSessoes, hojeLocal } from "../src/foco.ts";
import { criarServidor } from "../src/servidor.ts";

let servidor: Server;
let base: string;
let pasta: string;
let arquivo: string;

before(async () => {
  pasta = mkdtempSync(join(tmpdir(), "ara477-servidor-"));
  arquivo = join(pasta, "sessoes.json");
  servidor = criarServidor({ arquivo, intervaloMs: 0 });
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const porta = (servidor.address() as AddressInfo).port;
  base = `http://127.0.0.1:${porta}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
  rmSync(pasta, { recursive: true, force: true });
});

async function post(caminho: string, corpo: unknown): Promise<{ status: number; dados: any }> {
  const r = await fetch(base + caminho, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  return { status: r.status, dados: await r.json() };
}

test("GET / serve a página do timer mecânico", async () => {
  const r = await fetch(base + "/");
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /ARA 477/);
  assert.match(html, /timer mecânico|mostrador/);
  assert.match(html, /id="anel"/);
  assert.doesNotMatch(html, /https?:\/\/cdn|fonts\.googleapis/);
});

test("GET /api/estado começa em foco 25:00 parado", async () => {
  const r = await fetch(base + "/api/estado");
  assert.equal(r.status, 200);
  const e = await r.json();
  assert.equal(e.fase, "foco");
  assert.equal(e.restanteSeg, 1500);
  assert.equal(e.tempoFormatado, "25:00");
  assert.equal(e.config.focoMin, 25);
});

test("iniciar + avancar completa o foco, arma a pausa e grava a sessão", async () => {
  const inicio = await post("/api/iniciar", { tarefa: "Testar o sino" });
  assert.equal(inicio.status, 200);
  assert.equal(inicio.dados.rodando, true);
  const meio = await post("/api/avancar", { segundos: 600 });
  assert.equal(meio.dados.restanteSeg, 900);
  const fim = await post("/api/avancar", { segundos: 900 });
  assert.equal(fim.dados.fase, "pausa");
  assert.equal(fim.dados.rodando, false);
  assert.equal(fim.dados.focosConcluidos, 1);
  const gravadas = carregarSessoes(arquivo);
  assert.equal(gravadas.length, 1);
  assert.equal(gravadas[0].tarefa, "Testar o sino");
  assert.equal(gravadas[0].duracaoSeg, 1500);
  assert.equal(gravadas[0].concluida, true);
});

test("estatísticas de hoje refletem o foco gravado", async () => {
  const r = await fetch(base + "/api/estatisticas");
  const e = await r.json();
  assert.equal(e.data, hojeLocal());
  assert.equal(e.focosConcluidos, 1);
  assert.equal(e.minutosFoco, 25);
  const vazia = await (await fetch(base + "/api/estatisticas?data=2020-01-01")).json();
  assert.equal(vazia.sessoes, 0);
});

test("pular registra parcial não concluída", async () => {
  await post("/api/iniciar", {}); // pausa de 5 min
  await post("/api/avancar", { segundos: 120 });
  const pulada = await post("/api/pular", {});
  assert.equal(pulada.dados.fase, "foco");
  assert.equal(pulada.dados.ciclo, 2);
  const gravadas = carregarSessoes(arquivo);
  const ultima = gravadas[gravadas.length - 1];
  assert.equal(ultima.fase, "pausa");
  assert.equal(ultima.duracaoSeg, 120);
  assert.equal(ultima.concluida, false);
});

test("acertar minutos pelo mostrador sem começar a girar", async () => {
  const r = await post("/api/iniciar", { minutos: 45, apenasAcertar: true });
  assert.equal(r.status, 200);
  assert.equal(r.dados.totalSeg, 2700);
  assert.equal(r.dados.rodando, false);
  const invalido = await post("/api/iniciar", { minutos: 999, apenasAcertar: true });
  assert.equal(invalido.status, 400);
});

test("config nova vale para a fase armada; rodando, é recusada", async () => {
  const ok = await post("/api/config", { focoMin: 50, pausaMin: 10 });
  assert.equal(ok.status, 200);
  assert.equal(ok.dados.config.focoMin, 50);
  assert.equal(ok.dados.totalSeg, 3000);
  await post("/api/iniciar", { tarefa: "Rodada longa" });
  const recusada = await post("/api/config", { focoMin: 25 });
  assert.equal(recusada.status, 400);
  const invalida = await post("/api/pausar", {});
  assert.equal(invalida.dados.rodando, false);
  const fora = await post("/api/config", { focoMin: 0 });
  assert.equal(fora.status, 400);
  await post("/api/reiniciar", {});
});

test("erros: 404 rota, 405 método, 400 JSON e data inválidos", async () => {
  assert.equal((await fetch(base + "/api/soneca")).status, 404);
  const metodo = await fetch(base + "/api/estado", { method: "POST", body: "{}" });
  assert.equal(metodo.status, 405);
  assert.match(metodo.headers.get("allow") ?? "", /GET/);
  const jsonRuim = await fetch(base + "/api/iniciar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{quebrado",
  });
  assert.equal(jsonRuim.status, 400);
  assert.equal((await fetch(base + "/api/estatisticas?data=ontem")).status, 400);
  const avancarParado = await post("/api/avancar", { segundos: 60 });
  assert.equal(avancarParado.status, 400);
});
