"""Rebuild css/portrait-{light,dark}.svg, the dotted portrait, from portrait.png.

Usage: uv run --with pillow==11.3.0 build-portrait.py

The page uses the SVGs as masks, so the dots take whatever ink is around them.
"light" is for blue ink on light paper and prints the shadows; "dark" is for pale
ink on blue and prints the lights. Neither is a negative of the other. Local
contrast is raised first, or brow and eye merge into a pair of sunglasses.
The shapes below are traced to this photo, in its pixels: FIGURE drops the wall
behind Lucas, SOLID fills the blown-out highlights inside him with white, SHIRT
tells his neck and T-shirt from the jacket, and RETOUCH sets the tone by hand
where a feature is only a few dots wide. A new photo needs them redrawn.
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).parent
CROP_X, CROP_Y, W, H = 48, 4, 420, 520
COLS, LEVELS = 156, 16
UNIT = 10  # units per dot in the SVG, so coordinates stay short integers
ROW = 0.866
TOP, FULL = 5.6, 5.9  # radius of the darkest dot; FULL is just over 10/sqrt(3), so solid areas close
FIGURE = [(170, 60), (200, 20), (250, 8), (310, 16), (345, 50), (335, 110), (318, 150), (308, 175), (304, 222), (345, 248), (370, 270), (414, 298), (434, 340), (448, 400), (466, 607), (58, 607), (64, 470), (86, 340), (110, 302), (158, 260), (205, 226), (206, 192), (180, 170)]
SOLID = [(203, 110), (225, 78), (262, 68), (302, 74), (304, 120), (302, 160), (290, 196), (302, 230), (345, 264), (366, 282), (400, 306), (420, 345), (434, 400), (448, 607), (72, 607), (78, 470), (98, 345), (118, 314), (164, 274), (212, 236), (212, 190), (200, 160)]

SHIRT = [(206, 190), (303, 190), (303, 236), (314, 268), (318, 607), (222, 607), (196, 400), (190, 280), (206, 240)]
JACKET = 0.2  # least ink on the jacket in the light version, so its outline closes
# (brightness from 0 to 1, how much of it to use, shape), painted in this order
RETOUCH = [
    # lids and the skin under the eyes: lighter, or eye and brow merge
    (0.55, 0.75, [(212, 116), (220, 112.5), (246, 111), (249, 123), (240, 132), (211, 132)]),
    (0.55, 0.75, [(268, 112), (296, 113.5), (300, 120), (297, 132), (274, 131), (267, 120)]),
    # the shaded upper half of each eye with its lashes, the white below, the iris
    (0.12, 1, [(214, 123), (218, 118.4), (225, 116), (237, 116), (243, 118.4), (246, 123), (240, 120.7), (220, 120.7)]),
    (0.12, 1, [(269, 121), (273, 118.4), (278, 116), (289, 116), (295, 118.4), (300, 123), (293, 120.7), (273, 120.7)]),
    (0.9, 1, [(219, 120.7), (241, 120.7), (243, 123), (219, 123)]),
    (0.9, 1, [(272, 120.7), (293, 120.7), (296, 123), (273, 123)]),
    (0, 1, [(225.5, 118), (234.5, 118), (234.5, 123), (225.5, 123)]),
    (0, 1, [(277.5, 118), (286.5, 118), (286.5, 123), (277.5, 123)]),
    # the cheek beside the mouth, the lips, and the smile: a line whose ends turn up
    (0.98, 1, [(274, 140), (302, 140), (302, 185), (277, 185), (274, 172)]),
    (0.5, 0.9, [(228, 164), (238, 164), (246, 172.2), (246, 175), (232, 175)]),
    (0.42, 1, [(238, 169.7), (247, 164.9), (253, 163), (259, 165), (265, 163.5), (272, 164.9), (279, 169.7)]),
    (0.5, 0.9, [(245, 172), (274, 172), (268, 176), (260, 177.5), (251, 176.5)]),
    (0.24, 1, [(231, 167), (242, 167), (249, 169), (268, 169), (274, 167), (283, 167), (281, 170), (274, 172), (243, 172), (234, 170)]),
    (0.05, 1, [(241, 169.7), (276, 169.7), (272, 172.2), (245, 172.2)]),
]

def mask(size: tuple[int, int], shape: list[tuple[int, int]]) -> Image.Image:
    out = Image.new("L", size, 0)
    ImageDraw.Draw(out).polygon(shape, fill=255)
    return out


def tones() -> tuple[Image.Image, Image.Image, Image.Image]:
    """The photo's brightness, its average around each point, and where the figure is."""
    photo = Image.open(ROOT / "portrait.png").convert("RGBA")
    filled = Image.new("RGBA", photo.size, (0, 0, 0, 0))
    filled.paste("white", mask=mask(photo.size, SOLID))
    filled.alpha_composite(photo)

    def soft(image: Image.Image, radius: float) -> Image.Image:
        # Blur ink and coverage apart, so the cut-out's edge does not darken.
        alpha = image.getchannel("A").point(lambda v: 255 if v > 127 else 0)
        ink = ImageChops.multiply(image.convert("L"), alpha)
        a, g = (c.filter(ImageFilter.GaussianBlur(radius)) for c in (alpha, ink))
        out = Image.new("L", photo.size, 255)
        out.putdata([min(255, round(255 * v / c)) if c > 8 else 255 for v, c in zip(g.getdata(), a.getdata())])
        return out

    figure = ImageChops.multiply(filled.getchannel("A"), mask(photo.size, FIGURE))
    # The average leaves out the white filling, which would darken everything beside it.
    return soft(filled, 0.7), soft(photo, 4), figure


def retouch(size: tuple[int, int]) -> tuple[Image.Image, Image.Image]:
    """RETOUCH as a layer: its brightness and how much of it covers the photo."""
    big = 4
    tone, cover = Image.new("L", (size[0] * big, size[1] * big), 0), Image.new("L", (size[0] * big, size[1] * big), 0)
    for value, strength, shape in RETOUCH:
        outline = [(x * big, y * big) for x, y in shape]
        ImageDraw.Draw(tone).polygon(outline, fill=round(255 * value))
        ImageDraw.Draw(cover).polygon(outline, fill=round(255 * strength))
    return tone.resize(size, Image.Resampling.BOX), cover.resize(size, Image.Resampling.BOX)


def clamp(x: float) -> float:
    return min(1.0, max(0.0, x))


def dots(fine: Image.Image, wide: Image.Image, figure: Image.Image, dark: bool) -> str:
    pitch = W / COLS
    shirt, (paint, cover) = mask(fine.size, SHIRT), retouch(fine.size)
    level: dict[tuple[int, int], int] = {}
    for row in range(int((H / pitch - 0.5) / ROW) + 1):
        for col in range(COLS):
            x = (col + (1 if row % 2 else 0.5)) * pitch
            at = (round(x + CROP_X), min(fine.height - 1, round((row * ROW + 0.5) * pitch + CROP_Y)))
            if figure.getpixel(at) < 128:
                continue
            here, around = fine.getpixel(at) / 255, wide.getpixel(at) / 255
            tone = clamp(here + 2.2 * (here - around))
            tone += (paint.getpixel(at) / 255 - tone) * cover.getpixel(at) / 255
            area = clamp((tone - 0.07) / 0.6) ** 1.25 if dark else clamp((0.72 - tone) / 0.7) ** 1.1
            if not dark and at[1] > 230 and not shirt.getpixel(at):
                area = max(area, JACKET)
            size = round(area**0.5 * LEVELS)
            if size >= LEVELS - 1:
                size = LEVELS  # near-solid prints solid, not as pinholes
            if size >= 3:
                level[row, col] = size

    def neighbours(row: int, col: int) -> int:
        side = col if row % 2 else col - 1
        around = [(row, col - 1), (row, col + 1), *((r, c) for r in (row - 1, row + 1) for c in (side, side + 1))]
        return sum(place in level for place in around)

    paths: dict[int, list[str]] = {}
    pen: dict[int, tuple[int, int]] = {}
    for (row, col), size in level.items():
        if neighbours(row, col) < 2:
            continue  # a speck of wall
        x, y = col * UNIT + (UNIT if row % 2 else UNIT // 2), round((0.5 + row * ROW) * UNIT)
        px, py = pen.get(size, (0, 0))
        paths.setdefault(size, []).append(f"m{x - px} {y - py}h0")
        pen[size] = (x, y)
    body = "".join(
        f'<path stroke-width="{2 * (FULL if n == LEVELS else TOP * n / LEVELS):.2f}" d="{"".join(paths[n])}"/>' for n in sorted(paths)
    )
    view = f"0 0 {COLS * UNIT} {round(H / pitch * UNIT)}"
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" stroke="#000" stroke-linecap="round">{body}</svg>\n'


if __name__ == "__main__":
    drawing = tones()
    for theme in ("light", "dark"):
        (ROOT / f"css/portrait-{theme}.svg").write_text(dots(*drawing, theme == "dark"))
