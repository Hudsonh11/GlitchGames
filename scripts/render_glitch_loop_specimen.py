#!/usr/bin/env python3
"""Render the shareable Glitch Loop font specimen."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = Path("/tmp/glitch-loop-font")
W, H = 1800, 1400
BG = "#0d0c14"
PANEL = "#151320"
WHITE = "#f4f7fb"
MUTED = "#9da4b8"
CYAN = "#00dce8"
PURPLE = "#a970ff"
LINE = "#292638"

image = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(image)
regular = OUT / "GlitchLoop.ttf"
bold = OUT / "GlitchLoopBold.ttf"


def font(size: int, heavy: bool = False):
    return ImageFont.truetype(str(bold if heavy else regular), size)

# Subtle layout grid.
for x in range(0, W, 90):
    d.line((x, 0, x, H), fill="#12101c", width=1)
for y in range(0, H, 90):
    d.line((0, y, W, y), fill="#12101c", width=1)

d.rounded_rectangle((55, 50, W - 55, H - 50), radius=34, fill=PANEL, outline=LINE, width=2)
d.text((105, 90), "GLITCH GAMES  /  ORIGINAL TYPE SYSTEM", font=font(25, True), fill=CYAN)
d.text((100, 145), "Glitch Loop", font=font(104, True), fill=WHITE)
d.text((106, 275), "A continuous-line display face for play, progress and everything between.", font=font(30), fill=MUTED)
d.line((105, 345, W - 105, 345), fill=LINE, width=2)

d.text((105, 385), "UPPERCASE", font=font(24, True), fill=PURPLE)
d.text((105, 425), "ABCDEFGHIJKLM", font=font(64), fill=WHITE)
d.text((105, 505), "NOPQRSTUVWXYZ", font=font(64), fill=WHITE)

d.text((105, 605), "LOWERCASE", font=font(24, True), fill=PURPLE)
d.text((105, 645), "abcdefghijklm", font=font(60), fill=WHITE)
d.text((105, 720), "nopqrstuvwxyz", font=font(60), fill=WHITE)

d.text((105, 820), "TABULAR NUMERALS", font=font(24, True), fill=PURPLE)
d.text((105, 860), "0123456789", font=font(82, True), fill=CYAN)
d.text((105, 970), "12,345   99.9%   £5.99", font=font(50), fill=WHITE)

d.text((105, 1070), "MATCHING SYMBOLS", font=font(24, True), fill=PURPLE)
d.text((105, 1110), "& @ ? ! # % + = × ÷ ∞ ★ ✓ ♥ →", font=font(54), fill=WHITE)

# A compact weight comparison on the right.
d.rounded_rectangle((1240, 385, 1665, 795), radius=28, fill=BG, outline=LINE, width=2)
d.text((1280, 425), "REGULAR", font=font(22), fill=MUTED)
d.text((1280, 470), "Loop 48", font=font(52), fill=WHITE)
d.text((1280, 555), "BOLD", font=font(22, True), fill=CYAN)
d.text((1280, 600), "Loop 70", font=font(52, True), fill=WHITE)
d.text((1280, 690), "2026", font=font(58, True), fill=PURPLE)

d.line((105, 1220, W - 105, 1220), fill=LINE, width=2)
d.text((105, 1255), "Rounded terminals  /  Loop accents  /  Theme-aware colour  /  Sharp at any size", font=font(28), fill=MUTED)
d.text((105, 1310), "Glitch Loop Regular + Bold  •  114 characters per weight", font=font(22), fill=CYAN)

image.save(OUT / "Glitch-Loop-Specimen.png", optimize=True)
print(OUT / "Glitch-Loop-Specimen.png")
