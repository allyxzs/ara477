# ARA 477 · Foco

![Demonstração do ARA 477 Foco: o mostrador do timer mecânico gira de volta até o zero e o sino balança](assets/demo.gif)

![Logo do ARA 477 Foco](assets/logo.svg)

**Gire a corda, foque até o sino.**

O Foco é um Pomodoro local com cara de timer mecânico de cozinha:
esmalte vermelho, mostrador giratório que você arrasta para acertar os
minutos, catraca que clica a cada 5 e sino dourado que toca no fim de
cada fase. Por baixo do objeto, a máquina de estados clássica — foco,
pausa curta, foco, pausa curta… e pausa longa a cada 4 focos — com
registro de sessões e estatísticas do dia gravados num JSON no seu
disco.

Nada sai da máquina: sem rede, sem conta, sem nuvem. O servidor web
escuta só em `127.0.0.1:4770` e as sessões ficam em
`~/.ara477-foco.json`. Faz parte da família ARA 4xx, ferramentas de
dev locais e privadas, cada número um agente especialista que roda na
sua máquina.

![Print da bancada: timer mecânico em 17:00 e a caderneta com os valores da demo](assets/print.png)

![Gráfico da manhã da demo: timer com a cunha de 25 minutos e minutos por tarefa](assets/grafico.svg)

## A manhã de exemplo (demo)

A demo roda uma manhã fictícia embutida, com datas fixas
(2026-12-14) — determinística em qualquer máquina e dentro de clone
git, sem depender do relógio. A mesma manhã está em
[`exemplo/sessoes.json`](exemplo/sessoes.json). Valores reais da
saída de `bin/ara477 demo`:

- **5 de 6 focos concluídos (83,3% de conclusão, 1 interrompido)** em
  11 sessões registradas.
- **125 minutos de foco** concluídos, 140 contando o foco interrompido
  de 15 minutos ("Planejar semana", pulado no meio).
- **4 pausas curtas + 1 longa = 35 minutos** de pausa.
- Por tarefa: Corrigir testes 50 min (2 focos), Escrever README
  50 min (2 focos), Revisar capítulo 3 25 min (1 foco), Planejar
  semana 15 min (0 concluídos).
- Foco concluído por hora: 09h 50 min, 10h 50 min, 11h 25 min.

E a máquina de estados, simulada por uma rodada inteira na demo:

```
Foco 25:00 (ciclo 1) → sino! próxima: Pausa 5:00 (ciclo 1, focos concluídos: 1)
Pausa 5:00 (ciclo 1) → sino! próxima: Foco 25:00 (ciclo 2, focos concluídos: 1)
Foco 25:00 (ciclo 2) → sino! próxima: Pausa 5:00 (ciclo 2, focos concluídos: 2)
Pausa 5:00 (ciclo 2) → sino! próxima: Foco 25:00 (ciclo 3, focos concluídos: 2)
Foco 25:00 (ciclo 3) → sino! próxima: Pausa 5:00 (ciclo 3, focos concluídos: 3)
Pausa 5:00 (ciclo 3) → sino! próxima: Foco 25:00 (ciclo 4, focos concluídos: 3)
Foco 25:00 (ciclo 4) → sino! próxima: Pausa longa 15:00 (ciclo 4, focos concluídos: 4)
Pausa longa 15:00 (ciclo 4) → sino! próxima: Foco 25:00 (ciclo 1, focos concluídos: 4)
```

## Como funciona

- **Girar a corda** começa (ou retoma) a fase. Ao zerar, o sino toca,
  a sessão é gravada e a próxima fase já fica armada — parada,
  esperando você girar de novo. Nada começa sozinho.
- **Arrastar o anel vermelho** gira o mostrador e acerta os minutos
  da fase (1 a 60 pelo anel; até 120 pela API), com clique de catraca
  a cada 5 minutos. Durante a contagem, o disco gira de volta sozinho
  e a cunha vermelha encolhe até sumir no zero.
- **Segurar** pausa sem perder o restante. **Pular fase** registra o
  parcial como não concluído — foco pulado não conta nas estatísticas
  de concluídos nem dispara a pausa longa. **Zerar** volta ao ciclo 1.
- A **caderneta de receita** guarda a tarefa da rodada e os tempos:
  foco 25, pausa 5, pausa longa 15, pausa longa a cada 4 focos (tudo
  configurável, com limites validados).
- O **quadro de giz** mostra o dia (focos, minutos, pausas, taxa de
  conclusão e um tomate por foco concluído) e o **cupom de papel**
  lista as últimas sessões de hoje, com ✓/✗.

## Como rodar

Requer Node ≥ 22 (o TypeScript roda com o type stripping nativo, sem
build e sem dependências — só a stdlib).

```sh
bin/ara477 demo              # manhã fictícia + rodada simulada
bin/ara477 demo --json       # a mesma demo em JSON
bin/ara477 serve             # timer web em http://127.0.0.1:4770
bin/ara477 serve 8080        # outra porta, ainda só em 127.0.0.1
bin/ara477 grafico           # imprime assets/grafico.svg
bin/ara477 historico         # estatísticas de hoje do arquivo local
bin/ara477 historico --data 2026-12-14 --arquivo exemplo/sessoes.json
bin/ara477 help
```

Ou pelos atalhos do `Makefile`: `make demo`, `make serve`,
`make test`, `make grafico`, `make assets`, `make check`.

As sessões são gravadas em `~/.ara477-foco.json` (escrita atômica:
temporário + rename). Para usar outro arquivo, defina a variável
`ARA477_ARQUIVO`. O formato é JSON simples e legível:

```json
{
  "versao": 1,
  "sessoes": [
    {
      "id": "demo-01",
      "tarefa": "Revisar capítulo 3",
      "fase": "foco",
      "inicio": "2026-12-14T09:00:00-03:00",
      "fim": "2026-12-14T09:25:00-03:00",
      "duracaoSeg": 1500,
      "concluida": true,
      "ciclo": 1
    }
  ]
}
```

## Web e API

A página é um objeto só: timer mecânico sobre a bancada de madeira,
parede de azulejos, caderneta pautada, quadro de giz e cupom de
sessões — CSS/SVG desenhados à mão, fontes do sistema, zero CDN,
funciona offline. O sino e a catraca usam WebAudio (sem arquivos de
áudio); se o navegador bloquear o som, o sino ainda balança na tela.

API JSON (erros com `{ "erro": "..." }`):

| Rota | Método | O que faz |
| --- | --- | --- |
| `/` | GET | a página do timer mecânico |
| `/api/estado` | GET | fase, ciclo, restante, total, tarefa, config |
| `/api/sessoes` | GET | histórico gravado no disco |
| `/api/estatisticas?data=AAAA-MM-DD` | GET | estatísticas do dia (padrão: hoje) |
| `/api/iniciar` | POST | `{tarefa?, minutos?, apenasAcertar?}` — gira a corda; com `apenasAcertar`, só acerta o mostrador |
| `/api/pausar` | POST | segura o mostrador |
| `/api/pular` | POST | pula a fase e registra o parcial |
| `/api/reiniciar` | POST | volta ao ciclo 1 |
| `/api/config` | POST | `{focoMin, pausaMin, pausaLongaMin, ciclosAtePausaLonga}` (só com o timer parado) |
| `/api/avancar` | POST | `{segundos}` — adianta o relógio (testes e pressa) |

Status: `200` ok, `400` corpo/config/data inválidos, `404` rota
desconhecida, `405` método errado numa rota conhecida (com `Allow`).

Exemplo rápido, sem abrir o navegador:

```sh
bin/ara477 serve &
curl -s -X POST localhost:4770/api/iniciar -d '{"tarefa":"Escrever README"}'
curl -s localhost:4770/api/estado
curl -s "localhost:4770/api/estatisticas?data=2026-12-14"
```

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
```

São 33 testes reais, sem mocks da lógica:

- `tests/foco.test.ts` — máquina de estados (foco→pausa, 4º foco→
  pausa longa, pausa longa→ciclo 1, pular sem contar, excesso de
  segundos sem vazar), config validada, estatísticas com os
  valores-âncora da demo e persistência local (roundtrip, arquivo
  ausente, arquivo corrompido).
- `tests/servidor.test.ts` — sobe o servidor numa porta efêmera em
  `127.0.0.1`: página, estado inicial, iniciar+avançar gravando a
  sessão no disco, pular registrando parcial, config recusada com o
  timer rodando e os status 400/404/405.
- `tests/cli.test.ts` — demo e âncoras, `demo --json`,
  `assets/grafico.svg` reproduzido byte a byte, `historico` sobre o
  exemplo, help/versão/comando desconhecido.

O CI (`.github/workflows/ci.yml`, ubuntu-24.04 + Node 22) roda os
testes, a demo e confere que o gráfico gerado é idêntico ao gravado.

Os assets visuais são gerados da saída real da demo:
`python3 tools/gerar_assets.py` (PIL) desenha a bancada e produz
`assets/demo.gif` e `assets/print.png` em 820×460.

## Estrutura

```
bin/ara477            lançador (sh → node src/main.ts)
src/foco.ts           máquina de estados, estatísticas, persistência
src/exemplo.ts        manhã fictícia da demo + simulação da rodada
src/grafico.ts        SVG determinístico (820×460)
src/pagina.ts         a bancada web (timer, caderneta, quadro, cupom)
src/servidor.ts       servidor 127.0.0.1:4770 + API JSON
src/main.ts           CLI demo/serve/grafico/historico/help
tests/                foco, servidor e CLI
tools/gerar_assets.py demo.gif e print.png via PIL
exemplo/sessoes.json  a manhã da demo em arquivo
assets/               logo.svg, demo.gif, print.png, grafico.svg
```

## Limitações honestas

- O timer vive no processo do servidor: fechar o terminal no meio de
  um foco perde a fase em andamento (as sessões já concluídas estão
  gravadas). Não há daemon nem sincronização entre máquinas — é local
  de propósito.
- O relógio interno avança de 1 em 1 segundo; se a máquina dormir no
  meio do foco, o sino atrasa pelo tempo do sono. Para a maioria dos
  Pomodoros isso é até justo, mas não é um cronômetro de precisão.
- Estatísticas agrupam pelo dia em que a sessão **começou** (prefixo
  do ISO local gravado); um foco que cruza a meia-noite conta no dia
  em que você girou a corda.
- O arquivo de sessões é um JSON único, sem trava entre processos:
  rodar dois servidores apontando para o mesmo arquivo pode fazer um
  sobrescrever o registro do outro.
- O som do sino depende do WebAudio do navegador e de uma interação
  prévia na página; sem isso, só o balanço visual avisa.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).
