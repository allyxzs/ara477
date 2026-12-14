# Makefile do ARA 477 Foco — Pomodoro em TypeScript.
# Node 22+ com type stripping nativo: sem build, sem dependências.

.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara477 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara477 demo

grafico:
	./bin/ara477 grafico > assets/grafico.svg

serve:
	./bin/ara477 serve

assets:
	python3 tools/gerar_assets.py

check: test
	./bin/ara477 grafico > /tmp/ara477-grafico-check.svg
	diff assets/grafico.svg /tmp/ara477-grafico-check.svg
	./bin/ara477 demo > /dev/null

clean:
	rm -rf node_modules dist
