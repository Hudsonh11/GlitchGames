#!/usr/bin/env python3
"""Generate Glitch Loop, an original rounded monoline display font.

The alphabet uses a continuous-line construction with small loop details inspired
by the owner's supplied reference. Numerals are tabular and symbols share the same
stroke, terminals and rounded geometry. Requires fonttools, shapely and brotli.
"""
from __future__ import annotations

import argparse
import math
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from shapely.geometry import LineString, MultiPolygon, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union


def circle(cx: float, cy: float, rx: float, ry: float | None = None) -> str:
    ry = rx if ry is None else ry
    k = 0.5522847498
    return (
        f"M {cx + rx} {cy} C {cx + rx} {cy + k * ry} {cx + k * rx} {cy + ry} {cx} {cy + ry} "
        f"C {cx - k * rx} {cy + ry} {cx - rx} {cy + k * ry} {cx - rx} {cy} "
        f"C {cx - rx} {cy - k * ry} {cx - k * rx} {cy - ry} {cx} {cy - ry} "
        f"C {cx + k * rx} {cy - ry} {cx + rx} {cy - k * ry} {cx + rx} {cy} Z"
    )


def ellipse_open(cx: float, cy: float, rx: float, ry: float, start: str = "top") -> str:
    if start == "right":
        return (
            f"M {cx + rx} {cy} C {cx + rx} {cy + ry * .56} {cx + rx * .56} {cy + ry} {cx} {cy + ry} "
            f"C {cx - rx * .56} {cy + ry} {cx - rx} {cy + ry * .56} {cx - rx} {cy} "
            f"C {cx - rx} {cy - ry * .56} {cx - rx * .56} {cy - ry} {cx} {cy - ry} "
            f"C {cx + rx * .56} {cy - ry} {cx + rx} {cy - ry * .56} {cx + rx} {cy}"
        )
    return circle(cx, cy, rx, ry).replace(" Z", "")


# Each glyph is (advance width, [SVG centreline paths]). Coordinates use a
# 1000-unit em, 700 cap height, 500 x-height and -200 descender.
G: dict[str, tuple[int, list[str]]] = {}


def add(chars: str, width: int, paths: list[str]) -> None:
    for char in chars:
        G[char] = (width, paths)


add("A", 640, [
    "M70 0 L280 640 Q300 700 320 640 L570 0",
    "M90 290 C220 290 410 300 385 245 C360 190 185 260 90 290",
])
add("B", 590, [
    "M80 0 L80 700 L300 700 C500 700 520 470 320 390 C170 335 130 365 190 395 C260 430 350 390 300 350",
    "M80 360 L300 350 C520 340 540 0 300 0 L80 0",
])
add("C", 600, ["M520 590 C470 680 350 730 230 680 C70 610 40 350 150 180 C250 30 450 20 540 130"])
add("D", 620, ["M80 0 L80 700 L270 700 C610 700 610 0 270 0 L80 0"])
add("E", 540, ["M480 700 L80 700 L80 0 L480 0", "M80 350 L420 350"])
add("F", 530, ["M80 0 L80 700 L480 700", "M80 350 L410 350"])
add("G", 640, [
    "M540 590 C490 680 360 730 230 670 C70 600 50 320 170 150 C280 0 510 40 540 200",
    "M320 340 C390 340 540 360 540 360 L540 280 C540 210 350 230 320 300 C290 370 430 390 540 360",
])
add("H", 620, [
    "M80 0 L80 700", "M540 0 L540 700",
    "M80 350 L540 350 M80 350 C160 350 230 430 170 440 C100 450 80 390 80 350",
])
add("I", 220, ["M110 0 L110 700"])
add("J", 500, ["M420 700 L420 160 C420 -30 120 -60 80 100"])
add("K", 620, [
    "M80 0 L80 700", "M540 700 L260 390 C150 300 130 430 230 430 C330 430 300 350 260 390 L540 0",
])
add("L", 540, ["M80 700 L80 0 C80 80 20 90 30 30 C40 -20 120 0 180 0 L480 0"])
add("M", 720, ["M70 0 L70 700 Q70 730 100 670 L320 170 Q350 100 380 170 L600 670 Q630 730 630 700 L630 0"])
add("N", 640, ["M80 0 L80 700 Q80 720 100 690 L520 40 Q540 0 540 40 L540 700"])
add("O", 640, [circle(320, 350, 250, 350)])
add("P", 580, ["M80 0 L80 700 L300 700 C550 700 550 350 300 350 L80 350"])
add("Q", 660, [circle(300, 360, 240, 340), "M250 80 C300 20 450 40 450 120 C450 210 300 180 250 120 C220 80 400 20 580 -40"])
add("R", 610, [
    "M80 0 L80 700 L300 700 C540 700 540 370 300 350 L80 350",
    "M100 370 C170 320 280 380 220 420 C160 460 110 400 150 370 L520 0",
])
add("S", 580, ["M500 610 C450 710 100 740 80 550 C60 370 480 420 500 220 C520 20 150 -40 70 90"])
add("T", 580, ["M40 700 L540 700", "M290 700 L290 0"])
add("U", 620, ["M70 700 L70 220 C70 -60 550 -60 550 220 L550 700"])
add("V", 620, ["M50 700 L280 80 C300 20 360 20 350 80 C340 140 280 130 280 80 L570 700"])
add("W", 820, ["M50 700 L190 80 Q210 20 240 100 L350 420 L460 100 Q490 20 510 80 L650 700"])
add("X", 600, ["M60 700 L540 0", "M60 0 L540 700"])
add("Y", 620, ["M50 700 L300 340 L300 0", "M570 700 L420 500 C350 410 470 350 500 430 C530 500 450 520 420 500"])
add("Z", 590, ["M60 700 L530 700 L100 80 C50 10 100 -30 160 10 L530 0"])

add("a", 580, [
    "M90 390 C110 470 230 520 340 480 C450 440 450 350 450 260 L450 120 C450 20 550 20 560 110",
    "M450 330 C330 310 150 250 110 340 C60 460 250 540 450 430",
])
add("b", 590, ["M80 700 L80 0", "M80 420 C180 540 490 540 500 300 C510 50 180 20 80 180"])
add("c", 540, ["M460 420 C390 530 160 540 90 390 C20 240 140 40 340 60 C400 70 440 100 470 140"])
add("d", 590, ["M500 700 L500 0", "M500 420 C400 540 90 540 80 300 C70 50 400 20 500 180"])
add("e", 560, ["M80 280 L470 280 C470 60 280 10 150 100 C20 190 40 430 200 490 C320 535 430 480 470 420"])
add("f", 400, ["M120 0 L120 500 C120 690 340 720 360 580", "M40 360 L300 360"])
add("g", 580, [circle(270, 300, 200, 220), "M470 500 L470 -60 C470 -240 180 -260 120 -100 C80 10 280 -10 280 -100 C280 -170 150 -150 120 -100"])
add("h", 580, ["M80 0 L80 700", "M80 330 C130 540 480 560 500 320 L500 0"])
add("i", 220, ["M110 0 L110 500", "M105 650 L115 650"])
add("j", 300, ["M210 500 L210 -80 C210 -230 30 -240 40 -100", "M205 650 L215 650"])
add("k", 550, ["M80 0 L80 700", "M480 500 L230 270 C150 200 130 320 220 320 C310 320 280 250 230 270 L500 0"])
add("l", 250, ["M120 700 L120 80 C120 -20 220 -20 220 60"])
add("m", 820, ["M70 0 L70 500", "M70 330 C110 540 390 540 400 320 L400 0", "M400 330 C440 540 720 540 740 320 L740 0"])
add("n", 580, ["M80 0 L80 500", "M80 330 C130 540 480 560 500 320 L500 0"])
add("o", 580, [circle(290, 270, 220, 230)])
add("p", 590, ["M80 -200 L80 500", "M80 420 C180 540 490 540 500 300 C510 50 180 20 80 180"])
add("q", 590, ["M500 -200 L500 500", "M500 420 C400 540 90 540 80 300 C70 50 400 20 500 180", "M500 -120 C550 -60 580 -20 550 10"])
add("r", 430, ["M80 0 L80 500", "M80 300 C120 510 340 540 390 420"])
add("s", 500, ["M420 430 C370 520 90 540 70 390 C50 250 410 300 430 150 C450 0 140 -30 60 70"])
add("t", 400, ["M200 650 L200 120 C200 0 350 0 360 90", "M50 430 L340 430"])
add("u", 580, ["M80 500 L80 180 C80 -40 430 -40 500 170 L500 500"])
add("v", 540, ["M40 500 L240 80 C260 20 320 20 310 80 C300 140 240 130 240 80 L500 500"])
add("w", 760, ["M40 500 L170 80 Q190 20 220 100 L320 350 L420 100 Q450 20 470 80 L600 500"])
add("x", 540, ["M50 500 L490 0", "M50 0 L490 500"])
add("y", 560, ["M40 500 L250 170 L500 500", "M250 170 L160 -100 C120 -220 300 -240 320 -130 C340 -30 180 -20 160 -100"])
add("z", 510, ["M50 500 L450 500 L90 80 C40 20 90 -20 150 10 L450 0"])

# Tabular lining numerals: every numeral has the same 600-unit advance.
add("0", 600, [circle(300, 350, 220, 340)])
add("1", 600, ["M150 540 L300 700 L300 0", "M140 0 L460 0"])
add("2", 600, ["M80 540 C80 770 520 780 520 520 C520 340 100 250 100 0 L520 0"])
add("3", 600, ["M90 600 C180 740 510 720 510 520 C510 390 390 350 290 350 C170 350 170 460 270 450 C370 440 360 340 290 350 C430 350 520 280 510 150 C490 -60 150 -40 80 100"])
add("4", 600, ["M440 700 L440 0", "M440 700 L70 220 L530 220", "M70 220 C160 220 230 300 170 320 C100 340 70 270 70 220"])
add("5", 600, ["M500 700 L150 700 L120 390 C250 480 520 420 520 210 C520 -30 180 -70 80 80", "M120 390 C80 330 170 280 220 340"])
add("6", 600, ["M480 650 C400 760 120 720 90 450 C60 180 160 0 330 0 C580 0 580 390 340 420 C200 440 100 360 100 260 C100 130 280 80 350 180"])
add("7", 600, ["M60 700 L540 700 L260 0", "M300 360 C360 310 450 380 400 430 C350 480 280 420 300 360"])
add("8", 600, ["M300 360 C100 460 40 100 240 20 C450 -60 570 210 400 330 C230 450 80 350 120 200 C160 50 360 40 440 160 C570 360 460 700 280 700 C70 700 50 420 300 360"])
add("9", 600, ["M120 50 C200 -60 480 -20 510 250 C540 520 440 700 270 700 C20 700 20 310 260 280 C400 260 500 340 500 440 C500 570 320 620 250 520"])

add(" ", 300, [])
add(".", 220, ["M105 0 L115 0"])
add(",", 240, ["M120 30 L130 30 Q130 -40 80 -90"])
add(":", 220, ["M105 100 L115 100", "M105 400 L115 400"])
add(";", 240, ["M120 400 L130 400", "M120 100 L130 100 Q130 20 80 -30"])
add("!", 240, ["M120 700 L120 230 C120 150 220 170 210 240 C200 310 120 290 120 230", "M115 30 L125 30"])
add("?", 540, ["M70 570 C70 760 460 760 460 550 C460 390 250 380 250 230 C250 150 350 160 350 230", "M245 20 L255 20"])
add("-", 480, ["M70 250 L410 250"])
add("–", 520, ["M60 300 L460 300"])
add("—", 760, ["M60 300 L700 300"])
add("_", 560, ["M40 -100 L520 -100"])
add("+", 560, ["M70 300 L490 300", "M280 90 L280 510"])
add("=", 560, ["M70 200 L490 200", "M70 400 L490 400"])
add("±", 560, ["M70 300 L490 300", "M280 90 L280 510", "M70 20 L490 20"])
add("×", 520, ["M90 90 L430 430", "M90 430 L430 90"])
add("÷", 560, ["M70 280 L490 280", "M275 500 L285 500", "M275 60 L285 60"])
add("/", 440, ["M40 0 L400 700"])
add("\\", 440, ["M40 700 L400 0"])
add("|", 220, ["M110 -150 L110 750"])
add("(", 340, ["M280 700 C60 520 60 180 280 0"])
add(")", 340, ["M60 700 C280 520 280 180 60 0"])
add("[", 340, ["M280 700 L80 700 L80 0 L280 0"])
add("]", 340, ["M60 700 L260 700 L260 0 L60 0"])
add("{", 380, ["M320 700 C170 700 200 540 180 420 C160 330 60 350 60 350 C160 350 180 250 180 150 C180 40 170 0 320 0"])
add("}", 380, ["M60 700 C210 700 180 540 200 420 C220 330 320 350 320 350 C220 350 200 250 200 150 C200 40 210 0 60 0"])
add("<", 520, ["M440 550 L80 300 L440 50"])
add(">", 520, ["M80 550 L440 300 L80 50"])
add("'", 200, ["M100 700 L100 520"])
add("\"", 320, ["M80 700 L80 520", "M240 700 L240 520"])
add("“", 360, ["M80 700 C40 620 80 540 140 540", "M240 700 C200 620 240 540 300 540"])
add("”", 360, ["M80 540 C120 620 80 700 20 700", "M240 540 C280 620 240 700 180 700"])
add("‘", 200, ["M100 700 C60 620 100 540 160 540"])
add("’", 200, ["M100 540 C140 620 100 700 40 700"])
add("•", 300, ["M145 250 L155 250"])
add("·", 240, ["M115 300 L125 300"])
add("…", 720, ["M105 0 L115 0", "M355 0 L365 0", "M605 0 L615 0"])
add("#", 680, ["M180 0 L240 700", "M440 0 L500 700", "M60 220 L620 220", "M40 480 L600 480"])
add("%", 760, [circle(150, 540, 100, 130), circle(610, 140, 100, 130), "M100 0 L660 700"])
add("£", 600, ["M480 620 C400 740 160 700 180 520 L220 220 C240 80 160 20 80 0 L520 0", "M80 340 L390 340"])
add("$", 600, ["M500 610 C450 710 120 740 100 550 C80 380 480 420 500 220 C520 20 160 -40 80 90", "M300 780 L300 -80"])
add("€", 620, ["M500 600 C400 740 100 660 80 350 C60 40 380 -40 500 100", "M40 280 L400 280", "M40 420 L400 420"])
add("&", 720, ["M570 0 L250 400 C60 620 400 760 450 580 C500 400 160 380 120 220 C80 60 320 -40 420 100 C520 240 300 320 180 430 C40 560 180 730 360 670 C480 630 560 540 650 480"])
add("@", 820, [
    "M650 570 C500 800 100 720 60 410 C20 100 350 -80 590 60 C770 160 790 460 650 520 C560 560 520 500 540 400",
    "M230 420 C240 520 420 540 480 460 L540 390 L540 250 C540 140 380 120 280 180 C160 250 150 400 230 420",
    "M540 390 C430 350 250 330 230 420",
])
add("*", 480, ["M240 80 L240 580", "M60 180 L420 480", "M60 480 L420 180"])
add("∞", 760, ["M380 300 C250 80 40 120 70 330 C100 540 280 480 380 300 C480 120 660 60 690 270 C720 480 510 520 380 300"])
add("★", 680, ["M340 680 L410 440 L660 440 L460 290 L530 50 L340 190 L150 50 L220 290 L20 440 L270 440 Z"])
add("✓", 640, ["M70 340 L240 140 C290 80 340 150 300 200 L570 620"])
add("♥", 680, ["M340 40 C220 180 40 300 60 480 C80 680 300 650 340 480 C380 650 600 680 620 480 C640 300 460 180 340 40 Z"])
add("→", 720, ["M60 300 L640 300", "M450 500 L640 300 L450 100"])
add("←", 720, ["M660 300 L80 300", "M270 500 L80 300 L270 100"])
add("↑", 520, ["M260 40 L260 660", "M60 460 L260 660 L460 460"])
add("↓", 520, ["M260 660 L260 40", "M60 240 L260 40 L460 240"])


def flatten_path(path: str, steps: int = 16) -> list[tuple[list[tuple[float, float]], bool]]:
    recording = RecordingPen()
    parse_path(path, recording)
    paths: list[tuple[list[tuple[float, float]], bool]] = []
    points: list[tuple[float, float]] = []
    current = (0.0, 0.0)
    start = current
    closed = False

    def flush() -> None:
        nonlocal points, closed
        if len(points) >= 2:
            paths.append((points, closed))
        points = []
        closed = False

    for operator, operands in recording.value:
        if operator == "moveTo":
            flush()
            current = tuple(map(float, operands[0]))
            start = current
            points = [current]
        elif operator == "lineTo":
            current = tuple(map(float, operands[0]))
            points.append(current)
        elif operator == "qCurveTo":
            controls = [tuple(map(float, p)) for p in operands]
            if len(controls) != 2:
                raise ValueError(f"Only simple quadratic segments are supported: {path}")
            control, end = controls
            origin = current
            for i in range(1, steps + 1):
                t = i / steps
                u = 1 - t
                points.append((u * u * origin[0] + 2 * u * t * control[0] + t * t * end[0], u * u * origin[1] + 2 * u * t * control[1] + t * t * end[1]))
            current = end
        elif operator == "curveTo":
            control1, control2, end = [tuple(map(float, p)) for p in operands]
            origin = current
            for i in range(1, steps + 1):
                t = i / steps
                u = 1 - t
                points.append((u**3 * origin[0] + 3 * u * u * t * control1[0] + 3 * u * t * t * control2[0] + t**3 * end[0], u**3 * origin[1] + 3 * u * u * t * control1[1] + 3 * u * t * t * control2[1] + t**3 * end[1]))
            current = end
        elif operator == "closePath":
            if points and points[-1] != start:
                points.append(start)
            current = start
            closed = True
            flush()
        elif operator not in {"endPath"}:
            raise ValueError(f"Unsupported path operation {operator}")
    flush()
    return paths


def stroked_geometry(paths: list[str], stroke: float):
    lines = []
    for path in paths:
        for points, _closed in flatten_path(path):
            if len(points) >= 2:
                lines.append(LineString(points).buffer(stroke / 2, cap_style="round", join_style="round", quad_segs=5))
    if not lines:
        return None
    return unary_union(lines).simplify(1.35, preserve_topology=True)


def draw_geometry(geometry, pen: TTGlyphPen) -> None:
    if geometry is None or geometry.is_empty:
        return
    polygons = list(geometry.geoms) if isinstance(geometry, MultiPolygon) else [geometry]
    for polygon in polygons:
        if not isinstance(polygon, Polygon) or polygon.area < 1:
            continue
        polygon = orient(polygon, sign=-1.0)
        rings = [polygon.exterior, *polygon.interiors]
        for ring in rings:
            coords = list(ring.coords)
            if len(coords) < 4:
                continue
            pen.moveTo(coords[0])
            for point in coords[1:-1]:
                pen.lineTo(point)
            pen.closePath()


def glyph_name(char: str) -> str:
    return f"uni{ord(char):04X}"


def build_font(weight: str, stroke: float, font_weight: int, output: Path) -> None:
    chars = sorted(G, key=ord)
    glyph_order = [".notdef", *[glyph_name(c) for c in chars]]
    glyphs = {}
    metrics = {}

    # A simple loop-shaped missing-glyph marker.
    notdef_geometry = stroked_geometry([circle(300, 350, 220, 320), "M200 200 L400 500", "M400 200 L200 500"], stroke)
    notdef_pen = TTGlyphPen(None)
    draw_geometry(notdef_geometry, notdef_pen)
    glyphs[".notdef"] = notdef_pen.glyph()
    metrics[".notdef"] = (600, 60)

    for char in chars:
        width, paths = G[char]
        pen = TTGlyphPen(None)
        draw_geometry(stroked_geometry(paths, stroke), pen)
        name = glyph_name(char)
        glyphs[name] = pen.glyph()
        metrics[name] = (width, 45 if paths else 0)

    font = FontBuilder(1000, isTTF=True)
    font.setupGlyphOrder(glyph_order)
    font.setupCharacterMap({ord(char): glyph_name(char) for char in chars})
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics(metrics)
    font.setupHorizontalHeader(ascent=820, descent=-250, lineGap=80)
    family = "Glitch Loop"
    subfamily = weight
    full_name = f"{family} {weight}"
    font.setupNameTable({
        "familyName": family,
        "styleName": subfamily,
        "uniqueFontIdentifier": f"{full_name} 1.0",
        "fullName": full_name,
        "psName": full_name.replace(" ", "-"),
        "version": "Version 1.000",
        "manufacturer": "Glitch Games",
        "designer": "Glitch Games",
        "description": "Original rounded continuous-loop display lettering with tabular numerals and matching symbols.",
        "licenseDescription": "Created for Glitch Games. All rights reserved.",
    })
    font.setupOS2(
        sTypoAscender=820,
        sTypoDescender=-250,
        sTypoLineGap=80,
        usWinAscent=900,
        usWinDescent=300,
        usWeightClass=font_weight,
        usWidthClass=5,
        fsSelection=32 if font_weight >= 600 else 64,
        achVendID="GLTG",
    )
    font.setupPost(underlinePosition=-110, underlineThickness=max(40, round(stroke)))
    font.setupMaxp()
    font.font["head"].macStyle = 1 if font_weight >= 600 else 0
    font.font["head"].fontRevision = 1.0
    font.font["post"].italicAngle = 0

    output.mkdir(parents=True, exist_ok=True)
    stem = "GlitchLoop" + ("Bold" if weight == "Bold" else "")
    ttf_path = output / f"{stem}.ttf"
    font.save(ttf_path)
    for flavor in ("woff", "woff2"):
        flavored = FontBuilder(1000, isTTF=True)
        # Reopen the saved TTF so each export starts from identical outlines.
        from fontTools.ttLib import TTFont
        export = TTFont(ttf_path)
        export.flavor = flavor
        export.save(output / f"{stem}.{flavor}")
    print(f"Built {full_name}: {len(chars)} mapped characters -> {ttf_path}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("/tmp/glitch-loop-font"))
    args = parser.parse_args()
    build_font("Regular", 48, 400, args.output)
    build_font("Bold", 70, 700, args.output)


if __name__ == "__main__":
    main()
