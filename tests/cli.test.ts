import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(RAIZ, "bin", "ara477");

function rodar(args: string[]): { status: number; saida: string } {
  const r = spawnSync(BIN, args, { encoding: "utf-8", cwd: RAIZ });
  return { status: r.status ?? 1, saida: r.stdout + r.stderr };
}

test("demo imprime os valores-âncora da manhã fictícia", () => {
  const { status, saida } = rodar(["demo"]);
  assert.equal(status, 0);
  assert.match(saida, /focos concluídos: 5 de 6 \(83\.3% de conclusão, 1 interrompido\)/);
  assert.match(saida, /minutos de foco: 125 concluídos, 140 contando o interrompido/);
  assert.match(saida, /pausas: 4 curtas \+ 1 longa = 35 minutos/);
  assert.match(saida, /próxima: Pausa longa 15:00/);
});

test("demo --json é JSON válido com as mesmas âncoras", () => {
  const dados = JSON.parse(execFileSync(BIN, ["demo", "--json"], { encoding: "utf-8", cwd: RAIZ }));
  assert.equal(dados.data, "2026-12-14");
  assert.equal(dados.estatisticas.minutosFoco, 125);
  assert.equal(dados.estatisticas.taxaConclusao, 83.3);
  assert.equal(dados.simulacao.length, 9);
});

test("grafico reproduz assets/grafico.svg byte a byte", () => {
  const gerado = execFileSync(BIN, ["grafico"], { encoding: "utf-8", cwd: RAIZ });
  const gravado = readFileSync(join(RAIZ, "assets", "grafico.svg"), "utf-8");
  assert.equal(gerado, gravado);
  assert.match(gerado, /125 min de foco/);
  assert.match(gerado, /width="820" height="460"/);
});

test("historico lê o exemplo e resume o dia", () => {
  const { status, saida } = rodar([
    "historico",
    "--data",
    "2026-12-14",
    "--arquivo",
    join(RAIZ, "exemplo", "sessoes.json"),
  ]);
  assert.equal(status, 0);
  assert.match(saida, /5 de 6 focos concluídos \(83\.3%\) · 125 min de foco/);
});

test("help, --version e comando desconhecido", () => {
  assert.match(rodar(["help"]).saida, /Gire a corda, foque até o sino/);
  assert.match(rodar(["--version"]).saida, /ara477-foco 1\.0\.0/);
  assert.equal(rodar(["soneca"]).status, 2);
  assert.equal(rodar(["serve", "99999"]).status, 2);
});
