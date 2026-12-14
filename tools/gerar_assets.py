#!/usr/bin/env python3
"""Gera assets/demo.gif e assets/print.png (820x460) do ARA 477 Foco.

A cena é a bancada da cozinha: parede de azulejos, timer mecânico de
esmalte vermelho com o mostrador girando de volta até o zero (a cunha
vermelha encolhe e os números giram junto), sino dourado que balança
no fim e a caderneta com os valores reais da demo (lidos de
`bin/ara477 demo --json`).
"""

import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
LARGURA, ALTURA = 820, 460

AZULEJO = (238, 244, 236)
JUNTA = (205, 224, 210)
MADEIRA = (138, 97, 60)
MADEIRA_CLARA = (166, 124, 82)
VERMELHO = (192, 57, 43)
VERMELHO_ESCURO = (123, 36, 28)
CUNHA = (231, 76, 60)
CREME = (253, 246, 227)
CREME_ESCURO = (226, 207, 163)
TINTA = (51, 48, 42)
SUAVE = (107, 98, 80)
OURO = (212, 160, 23)
OURO_ESCURO = (138, 100, 8)
PAPEL = (255, 253, 244)
LINHA_PAPEL = (219, 228, 234)
QUADRO = (46, 64, 56)


def fonte(tamanho: int, negrito: bool = False) -> ImageFont.FreeTypeFont:
    nome = "DejaVuSans-Bold.ttf" if negrito else "DejaVuSans.ttf"
    caminho = Path("/usr/share/fonts/truetype/dejavu") / nome
    if caminho.exists():
        return ImageFont.truetype(str(caminho), tamanho)
    return ImageFont.load_default()


def valores_demo() -> dict:
    saida = subprocess.run(
        [str(RAIZ / "bin" / "ara477"), "demo", "--json"],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(saida.stdout)


def ponto(cx, cy, r, minutos):
    ang = (minutos / 60) * math.pi * 2 - math.pi / 2
    return (cx + r * math.cos(ang), cy + r * math.sin(ang))


def desenhar(dados: dict, fracao: float) -> Image.Image:
    """fracao 0 = mostrador em 25:00; 1 = sino tocando no zero."""
    img = Image.new("RGB", (LARGURA, ALTURA), AZULEJO)
    d = ImageDraw.Draw(img)
    # parede de azulejos
    for x in range(0, LARGURA, 54):
        d.line([(x, 0), (x, 386)], fill=JUNTA, width=2)
    for y in range(0, 386, 54):
        d.line([(0, y), (LARGURA, y)], fill=JUNTA, width=2)
    for x in range(27, LARGURA, 54):
        for y in range(27, 386, 54):
            d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(207, 224, 210))
    # bancada de madeira
    d.rectangle([0, 386, LARGURA, ALTURA], fill=MADEIRA)
    d.rectangle([0, 386, LARGURA, 394], fill=MADEIRA_CLARA)
    for x in range(0, LARGURA, 136):
        d.line([(x, 394), (x, ALTURA)], fill=(122, 85, 51), width=2)

    d.text((36, 24), "ARA 477 · Foco", font=fonte(34, True), fill=TINTA)
    d.text((38, 66), "Gire a corda, foque até o sino", font=fonte(18), fill=SUAVE)

    # ---- o timer mecânico ----
    cx, cy, r = 232, 268, 112
    restante_min = 25 * (1 - fracao)
    giro_min = 25 * fracao  # o disco gira de volta conforme o tempo passa
    d.ellipse([cx - 112, cy + r + 18, cx + 112, cy + r + 44], fill=(110, 76, 44))
    d.polygon([(cx - 66, cy + r - 8), (cx - 84, cy + r + 30), (cx - 42, cy + r + 30), (cx - 36, cy + r - 8)], fill=(122, 74, 43))
    d.polygon([(cx + 66, cy + r - 8), (cx + 84, cy + r + 30), (cx + 42, cy + r + 30), (cx + 36, cy + r - 8)], fill=(122, 74, 43))
    # sino dourado (balança nos últimos quadros)
    balanco = int(7 * math.sin(fracao * 40)) if fracao > 0.94 else 0
    d.pieslice([cx - 46 + balanco, cy - r - 58, cx + 46 + balanco, cy - r + 34], 180, 360,
               fill=OURO, outline=OURO_ESCURO, width=3)
    d.ellipse([cx - 8 + balanco, cy - r - 70, cx + 8 + balanco, cy - r - 54],
              fill=OURO, outline=OURO_ESCURO, width=2)
    # corpo de esmalte + anel recartilhado
    d.ellipse([cx - r - 14, cy - r - 14, cx + r + 14, cy + r + 14],
              fill=VERMELHO, outline=VERMELHO_ESCURO, width=4)
    for i in range(60):
        x1, y1 = ponto(cx, cy, r + 13, i - giro_min)
        x2, y2 = ponto(cx, cy, r + 4, i - giro_min)
        d.line([(x1, y1), (x2, y2)], fill=VERMELHO_ESCURO, width=3)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=CREME, outline=(184, 168, 136), width=2)
    # cunha vermelha do tempo restante
    if restante_min > 0.15:
        d.pieslice([cx - r + 16, cy - r + 16, cx + r - 16, cy + r - 16],
                   -90, -90 + restante_min * 6, fill=CUNHA)
    # marcas e números girando com o disco
    for minuto in range(0, 60, 5):
        pos = minuto - giro_min
        x1, y1 = ponto(cx, cy, r - 6, pos)
        x2, y2 = ponto(cx, cy, r - 22, pos)
        d.line([(x1, y1), (x2, y2)], fill=TINTA, width=4)
        tx, ty = ponto(cx, cy, r - 42, pos)
        d.text((tx, ty), str(minuto), font=fonte(19, True), fill=TINTA, anchor="mm")
    # ponteiro fixo no topo + centro com o tempo
    d.polygon([(cx - 12, cy - r - 30), (cx + 12, cy - r - 30), (cx, cy - r - 4)], fill=TINTA)
    d.ellipse([cx - 52, cy - 52, cx + 52, cy + 52], fill=VERMELHO, outline=VERMELHO_ESCURO, width=3)
    segundos = int(round(restante_min * 60))
    d.text((cx, cy - 12), f"{segundos // 60}:{segundos % 60:02d}",
           font=fonte(30, True), fill=CREME, anchor="mm")
    d.text((cx, cy + 20), "Foco" if fracao < 1 else "sino!", font=fonte(16), fill=CREME, anchor="mm")

    # ---- caderneta de receita com os valores reais ----
    e = dados["estatisticas"]
    nx, ny, nw, nh = 452, 100, 330, 272
    d.rounded_rectangle([nx + 6, ny + 8, nx + nw + 6, ny + nh + 8], radius=4, fill=(190, 200, 190))
    d.rounded_rectangle([nx, ny, nx + nw, ny + nh], radius=4, fill=PAPEL, outline=(216, 205, 178), width=2)
    for y in range(ny + 52, ny + nh - 8, 28):
        d.line([(nx + 10, y), (nx + nw - 10, y)], fill=LINHA_PAPEL, width=1)
    d.line([(nx + 28, ny + 8), (nx + 28, ny + nh - 8)], fill=(232, 160, 160), width=1)
    d.text((nx + 42, ny + 16), "Receita do foco", font=fonte(21, True), fill=TINTA)
    linhas = [
        f"{e['focosConcluidos']} de {e['focos']} focos concluídos ({e['taxaConclusao']}%)",
        f"{e['minutosFoco']} min de foco · {e['minutosFocoTotal']} no total",
        f"{e['pausas']} pausas curtas + {e['pausasLongas']} longa = {e['minutosPausa']} min",
    ]
    for tarefa in e["tarefas"]:
        linhas.append(f"{tarefa['tarefa']}: {tarefa['minutos']} min")
    for i, linha in enumerate(linhas):
        d.text((nx + 42, ny + 54 + i * 25), linha, font=fonte(16), fill=TINTA)
    # tomates do dia
    for i in range(e["focosConcluidos"]):
        tx = nx + 52 + i * 34
        ty = ny + nh - 24
        d.ellipse([tx - 13, ty - 11, tx + 13, ty + 13], fill=CUNHA, outline=VERMELHO_ESCURO, width=2)
        d.polygon([(tx - 7, ty - 10), (tx + 7, ty - 10), (tx, ty - 18)], fill=(60, 112, 66))

    d.text((410, 428),
           "manhã fictícia de 2026-12-14 · 100% local, nada sai da máquina",
           font=fonte(15, True), fill=CREME, anchor="mm")
    return img


def main() -> None:
    dados = valores_demo()
    assets = RAIZ / "assets"
    assets.mkdir(exist_ok=True)
    quadros = [desenhar(dados, i / 27) for i in range(28)]
    quadros += [quadros[-1]] * 6
    quadros[0].save(
        assets / "demo.gif",
        save_all=True,
        append_images=quadros[1:],
        duration=110,
        loop=0,
    )
    desenhar(dados, 0.32).save(assets / "print.png")
    print("assets/demo.gif e assets/print.png gerados (820x460)")


if __name__ == "__main__":
    main()
