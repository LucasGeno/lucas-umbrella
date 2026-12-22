"""Rebuild css/portrait-{light,dark}.svg, the dotted portrait, from portrait.png.

Usage: uv run --with pillow==11.3.0 build-portrait.py

The page uses the SVGs as masks, so the dots take the theme's ink. Light paper
prints the shadows; dark paper prints the highlights, so neither is a negative.
FIGURE and SOLID are traced to this photo: FIGURE drops the wall behind Lucas,
SOLID fills the blown-out highlights inside him with white. A new photo needs
both redrawn, or a clean cut-out.
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).parent
CROP_X, CROP_Y, W, H = 48, 4, 420, 520
COLS, LEVELS = 104, 9
FIGURE = [(170, 60), (200, 20), (250, 8), (310, 16), (345, 50), (335, 110), (318, 150), (308, 175), (304, 222), (345, 248), (370, 270), (414, 298), (434, 340), (448, 400), (466, 607), (58, 607), (64, 470), (86, 340), (110, 302), (158, 260), (205, 226), (206, 192), (180, 170)]
SOLID = [(203, 110), (225, 78), (262, 74), (298, 84), (304, 120), (302, 160), (290, 196), (302, 230), (345, 264), (366, 282), (400, 306), (420, 345), (434, 400), (448, 607), (72, 607), (78, 470), (98, 345), (118, 314), (164, 274), (212, 236), (212, 190), (200, 160)]


def flatten() -> Image.Image:
    photo = Image.open(ROOT / "portrait.png").convert("RGBA")
    base = Image.new("RGBA", photo.size, (0, 0, 0, 0))
    ImageDraw.Draw(base).polygon(SOLID, fill="white")
    base.alpha_composite(photo)
    figure = Image.new("L", photo.size, 0)
    ImageDraw.Draw(figure).polygon(FIGURE, fill=255)
    out = Image.new("RGBA", photo.size, (0, 0, 0, 0))
    out.paste(base, mask=figure)
    return out


def dots(img: Image.Image, dark: bool) -> str:
    pitch = W / COLS
    unit = 10 / pitch  # ten units per dot, so coordinates stay short integers
    top = 5.6  # radius of the darkest halftone dot
    solid = 5.9  # just over 10/sqrt(3), so full-strength dots close the gaps
    paths: list[list[str]] = [[] for _ in range(LEVELS + 1)]
    row, y = 0, pitch / 2
    while y < H:
        x = pitch if row % 2 else pitch / 2
        while x < W:
            r, g, b, a = img.getpixel((round(x + CROP_X), min(img.height - 1, round(y + CROP_Y))))
            if a >= 128:
                lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255
                area = lum**1.3 * 0.8 if dark else (1 - lum) ** 0.8
                level = round(area**0.5 * LEVELS)
                if level == LEVELS - 1:
                    level = LEVELS  # near-solid cloth prints solid, not as pinholes
                if level > 1:
                    paths[level].append(f"M{x * unit:.0f} {y * unit:.0f}h0")
            x += pitch
        row, y = row + 1, y + pitch * 0.866
    body = "".join(
        f'<path stroke-width="{2 * (solid if n == LEVELS else top * n / LEVELS):.2f}" d="{"".join(p)}"/>' for n, p in enumerate(paths) if p
    )
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W * unit:.0f} {H * unit:.0f}" stroke="#000" stroke-linecap="round">{body}</svg>\n'


if __name__ == "__main__":
    flat = flatten()
    for theme in ("light", "dark"):
        (ROOT / f"css/portrait-{theme}.svg").write_text(dots(flat, theme == "dark"))
