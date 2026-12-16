"""Gera launcher/geekcode.ico a partir do mesmo desenho do favicon (fundo escuro, < > em degradê ciano→rosa)."""
from PIL import Image, ImageDraw

S = 1024
def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
CYAN, PINK = (0x00, 0xF5, 0xD4), (0xFF, 0x2A, 0x85)

img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=S // 4, fill=255)
img.paste((0x07, 0x09, 0x0E, 255), mask=mask)

grad = Image.new('RGBA', (S, S))
gp = grad.load()
for y in range(S):
    for x in range(S):
        gp[x, y] = lerp(CYAN, PINK, (x + y) / (2 * S)) + (255,)

stroke = Image.new('L', (S, S), 0)
d = ImageDraw.Draw(stroke)
u = S / 32
w = int(2.8 * u)
for pts in ([(12, 10), (6, 16), (12, 22)], [(20, 10), (26, 16), (20, 22)]):
    p = [(x * u, y * u) for x, y in pts]
    d.line(p, fill=255, width=w, joint='curve')
    for cx, cy in p:
        d.ellipse([cx - w / 2, cy - w / 2, cx + w / 2, cy + w / 2], fill=255)
img.paste(grad, mask=stroke)
img.save('geekcode.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('ok')
