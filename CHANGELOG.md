# Changelog

## 1.0.0 — 2026-12-14

- Lançamento do ARA 477 Foco: Pomodoro local em TypeScript (Node 22+,
  só stdlib) com cara de timer mecânico de cozinha.
- Máquina de estados foco → pausa → foco … → pausa longa a cada 4
  focos (tempos configuráveis), pular sem contar como concluído e
  mostrador giratório que se arrasta para acertar os minutos.
- Registro de sessões em JSON local (`~/.ara477-foco.json`, escrita
  atômica) e estatísticas do dia por tarefa e por hora.
- Bancada web só em `127.0.0.1:4770` com sino, caderneta de receita,
  quadro de giz e cupom de sessões; API JSON com 200/400/404/405.
- CLI `demo` determinística (manhã fictícia de 2026-12-14), `serve`,
  `grafico`, `historico` e `help`.
