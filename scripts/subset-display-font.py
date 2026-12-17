"""Regenerate the small pixel font for current display copy after npm run build."""
from html import unescape
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

# Preserve the original fallback order when a glyph occurs in multiple shards.
FONT_DIR = Path("public/fonts/fusion-pixel")
SOURCE = ("b81195c44dc9d92c", "cbf56e609122dade", "a7cfd960fed4f039",
          "26a59b6483cd422d", "6b522f3e4dc97247")
DISPLAY_PATTERNS = (
    r'<span class="brand-name">([^<]+)',
    r'<h1[^>]*>([^<]+)',
    r'<div class="hero-copy">\s*<h1[^>]*>[^<]+</h1>\s*<p>([^<]+)',
)

pages = [Path("dist") / file for file in ("index.html", "about/index.html", "posts/index.html", "404.html")]
markup = [page.read_text(encoding="utf-8") for page in pages]
remaining = {ord(char) for html in markup for pattern in DISPLAY_PATTERNS
             for text in re.findall(pattern, html) for char in unescape(text)}
if not remaining:
    raise SystemExit("No display copy found; build the site first.")

with TemporaryDirectory() as temp:
    parts = []
    for source in SOURCE:
        with TTFont(FONT_DIR / (source + ".woff2"), recalcTimestamp=False) as font:
            chars = remaining.intersection(font.getBestCmap())
            if not chars:
                continue
            remaining -= chars
            subset = Subsetter(Options())
            subset.populate(unicodes=chars)
            subset.subset(font)
            font.flavor = None
            part = Path(temp) / (source + ".ttf")
            font.save(part)
            parts.append(part)
    if not parts:
        raise SystemExit("No display glyphs matched the source fonts.")
    display = Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
    with TTFont(FONT_DIR / (SOURCE[0] + ".woff2")) as source:
        display["head"].created = source["head"].created
        display["head"].modified = source["head"].modified
    display.recalcTimestamp = False
    display.flavor = "woff2"
    display.save(FONT_DIR / "display.woff2")
