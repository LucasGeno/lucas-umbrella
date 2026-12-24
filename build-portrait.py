"""Rebuild css/portrait-{light,dark}.svg, the dotted portrait, from portrait.png.

Usage: uv run --with pillow==11.3.0 build-portrait.py

portrait.png is the photo of Lucas with the wall cut away. Every dot takes its size
from the photo: nothing is drawn or corrected by hand, so the likeness is the photo's.
The page uses the SVGs as masks, so the dots take whatever ink is around them.
"light" is for blue ink on light paper and prints the shadows; "dark" is for pale
ink on blue and prints the lights. Neither is a negative of the other.
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).parent
CROP_X, CROP_Y, W, H = 64, 5, 560, 693  # the part of the photo that is printed, in its pixels
COLS, LEVELS = 200, 16
UNIT = 10  # units per dot in the SVG, so coordinates stay short integers
ROW = 0.866
TOP, FULL = 5.6, 5.9  # radius of the darkest dot; FULL is just over 10/sqrt(3), so solid areas close
# brightness that prints darkest and lightest, curve, and how far local contrast is raised
LIGHT, DARK = (0.08, 0.60, 0.8, 0.8), (0.14, 0.70, 1.1, 0.8)
OUTLINE = 0.2  # least ink along the edge on light paper, so a pale sleeve keeps its shape


def soft(photo: Image.Image, radius: float) -> Image.Image:
    """The photo's brightness, blurred without the empty surroundings darkening its edge."""
    alpha = photo.getchannel("A")
    ink = ImageChops.multiply(photo.convert("L"), alpha)
    a, g = (c.filter(ImageFilter.GaussianBlur(radius)) for c in (alpha, ink))
    out = Image.new("L", photo.size, 255)
    out.putdata([min(255, round(255 * v / c)) if c > 8 else 255 for v, c in zip(g.getdata(), a.getdata())])
    return out


def dots(photo: Image.Image, dark: bool) -> str:
    pitch = W / COLS
    low, high, curve, contrast = DARK if dark else LIGHT
    fine, wide = soft(photo, pitch * 0.35), soft(photo, 6)
    alpha = photo.getchannel("A")
    figure = alpha.filter(ImageFilter.MinFilter(3))  # leaves out the rim, which holds some wall
    inside = alpha.filter(ImageFilter.MinFilter(9))
    paths: dict[int, list[str]] = {}
    pen: dict[int, tuple[int, int]] = {}
    for row in range(int((H / pitch - 0.5) / ROW) + 1):
        for col in range(COLS):
            across, down = col + (1 if row % 2 else 0.5), row * ROW + 0.5
            at = (min(photo.width - 1, round(across * pitch + CROP_X)), min(photo.height - 1, round(down * pitch + CROP_Y)))
            if figure.getpixel(at) < 128:
                continue
            here = fine.getpixel(at) / 255
            tone = here + contrast * (here - wide.getpixel(at) / 255)
            tone = min(1.0, max(0.0, (tone - low) / (high - low))) ** curve
            area = tone if dark else 1 - tone
            if not dark and inside.getpixel(at) < 128:
                area = max(area, OUTLINE)
            size = round(area**0.5 * LEVELS)
            if size >= LEVELS - 1:
                size = LEVELS  # near-solid prints solid, not as pinholes
            if size < 3:
                continue
            x, y = round(across * UNIT), round(down * UNIT)
            px, py = pen.get(size, (0, 0))
            paths.setdefault(size, []).append(f"m{x - px} {y - py}h0")
            pen[size] = (x, y)
    body = "".join(
        f'<path stroke-width="{2 * (FULL if n == LEVELS else TOP * n / LEVELS):.2f}" d="{"".join(paths[n])}"/>' for n in sorted(paths)
    )
    view = f"0 0 {COLS * UNIT} {round(H / pitch * UNIT)}"
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" stroke="#000" stroke-linecap="round">{body}</svg>\n'


if __name__ == "__main__":
    picture = Image.open(ROOT / "portrait.png").convert("RGBA")
    for theme in ("light", "dark"):
        (ROOT / f"css/portrait-{theme}.svg").write_text(dots(picture, theme == "dark"))
