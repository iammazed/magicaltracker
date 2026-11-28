"""Composite the iOS launch image: the twilight gradient, full bleed, with the mark on it.

    python scripts/build-ios-splash.py

Reads `assets/images/splash-icon.png` (the gold M, transparent) and the
`SkyGradient` stops out of `src/constants/theme.ts`, and writes
`assets/images/splash-ios.png`. Stdlib only — no Pillow, no sharp.

WHY THIS EXISTS
---------------
`app.json` can express one flat colour behind a centred image, so a gradient
launch screen has to BE the image. `enableFullScreenImage_legacy: true` pins the
image view to all four edges and `resizeMode: "cover"` makes it
`scaleAspectFill`, so this canvas is drawn edge to edge and cropped, not
letterboxed.

WHY THE GRADIENT IS VERTICAL WHEN `SkyCard`'S IS DIAGONAL
---------------------------------------------------------
Because the JS overlay has to match this image exactly at the handover, and a
diagonal cannot. The canvas is SQUARE and the app is portrait-only, so aspect
fill always scales to match HEIGHT (`max(viewW, viewH) / canvas` with
`viewH > viewW`) and crops the sides. A vertical ramp is unaffected by
horizontal cropping, so it maps 1:1 onto the screen and `expo-linear-gradient`
can reproduce it from the same stops. A diagonal ramp would be squeezed by
however much got cropped, differently on every device, and the overlay would
land a visibly different gradient on top of this one.

WHY THE MARK IS NOT RESIZED
---------------------------
`MARK` is the source PNG's own 512px, pasted at native size, so there is no
resampling and no softness. That makes the mark's share of the canvas
512/2868 — and under height-matched aspect fill, a share of the canvas IS a
share of the screen, on any device and at any pixel density. The overlay uses
that same fraction against `useWindowDimensions().height`. Change `CANVAS` or
`MARK` here and `MARK_FRACTION` in `src/components/animated-icon.tsx` has to
change with it; there is nothing that checks.

CANVAS is 2868, the pixel height of the tallest iPhone screen as of writing
(16 Pro Max), so nothing is upscaled today. A taller phone would upscale the
whole canvas by a few percent, which costs a little sharpness on the mark and
nothing at all on the gradient.
"""

import os
import re
import struct
import sys
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, 'assets', 'images', 'splash-icon.png')
THEME = os.path.join(ROOT, 'src', 'constants', 'theme.ts')
OUT = os.path.join(ROOT, 'assets', 'images', 'splash-ios.png')

CANVAS = 2868


def fail(message):
    print('build-ios-splash: ' + message)
    sys.exit(1)


def read_sky_gradient():
    """The stops, parsed rather than copied, so this cannot drift from the theme."""
    text = open(THEME, 'r', encoding='utf-8').read()
    match = re.search(r'export const SkyGradient = \[([^\]]*)\]', text)
    if not match:
        fail('SkyGradient not found in src/constants/theme.ts')
    stops = re.findall(r"'#([0-9A-Fa-f]{6})'", match.group(1))
    if len(stops) < 2:
        fail('SkyGradient needs at least two stops, found %d' % len(stops))
    return [tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) for s in stops]


def read_png_rgba(path):
    """Decode an 8-bit RGBA, non-interlaced PNG. Enough for our own asset, not a library."""
    data = open(path, 'rb').read()
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        fail('%s is not a PNG' % path)

    width = height = None
    idat = bytearray()
    pos = 8
    while pos < len(data):
        (length,) = struct.unpack('>I', data[pos:pos + 4])
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        if kind == b'IHDR':
            width, height, depth, color, comp, filt, interlace = struct.unpack('>IIBBBBB', body)
            if (depth, color, interlace) != (8, 6, 0):
                fail('%s must be 8-bit RGBA and non-interlaced, got depth=%d colour=%d interlace=%d'
                     % (path, depth, color, interlace))
        elif kind == b'IDAT':
            idat += body
        elif kind == b'IEND':
            break
        pos += 12 + length

    if width is None:
        fail('%s has no IHDR' % path)

    raw = zlib.decompress(bytes(idat))
    stride = width * 4
    if len(raw) != (stride + 1) * height:
        fail('%s: unexpected decompressed size' % path)

    # Reverse the per-row filters. bpp is 4, so `a` is the pixel to the left.
    out = bytearray(stride * height)
    prev = bytearray(stride)
    at = 0
    for y in range(height):
        kind = raw[at]
        at += 1
        row = bytearray(raw[at:at + stride])
        at += stride
        if kind == 1:
            for i in range(4, stride):
                row[i] = (row[i] + row[i - 4]) & 0xFF
        elif kind == 2:
            for i in range(stride):
                row[i] = (row[i] + prev[i]) & 0xFF
        elif kind == 3:
            for i in range(stride):
                left = row[i - 4] if i >= 4 else 0
                row[i] = (row[i] + ((left + prev[i]) >> 1)) & 0xFF
        elif kind == 4:
            for i in range(stride):
                a = row[i - 4] if i >= 4 else 0
                b = prev[i]
                c = prev[i - 4] if i >= 4 else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                best = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                row[i] = (row[i] + best) & 0xFF
        elif kind != 0:
            fail('%s: unknown filter type %d on row %d' % (path, kind, y))
        out[y * stride:(y + 1) * stride] = row
        prev = row
    return width, height, out


def gradient_row_colour(stops, y, height):
    """The stops are evenly spaced, which is what expo-linear-gradient does without `locations`."""
    t = y / (height - 1)
    span = 1.0 / (len(stops) - 1)
    index = min(int(t / span), len(stops) - 2)
    local = (t - index * span) / span
    a, b = stops[index], stops[index + 1]
    return bytes(int(round(a[c] + (b[c] - a[c]) * local)) for c in range(3))


def write_png_rgb(path, width, height, rows):
    """`rows` is an iterable of width*3 byte strings. Filter 2 (Up) — a vertical ramp
    becomes near-zero deltas, which is most of why this file is small."""
    raw = bytearray()
    prev = bytes(width * 3)
    for row in rows:
        raw.append(2)
        raw += bytes((row[i] - prev[i]) & 0xFF for i in range(len(row))) if row != prev \
            else bytes(len(row))
        prev = row

    def chunk(kind, body):
        return (struct.pack('>I', len(body)) + kind + body
                + struct.pack('>I', zlib.crc32(kind + body) & 0xFFFFFFFF))

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    open(path, 'wb').write(png)
    return len(png)


def main():
    stops = read_sky_gradient()
    mark_w, mark_h, mark = read_png_rgba(SOURCE)
    if mark_w != mark_h:
        fail('the mark is %dx%d; a square source keeps the centring arithmetic honest'
             % (mark_w, mark_h))
    if mark_w > CANVAS:
        fail('the mark (%d) is larger than the canvas (%d)' % (mark_w, CANVAS))

    offset = (CANVAS - mark_w) // 2
    mark_stride = mark_w * 4

    rows = []
    for y in range(CANVAS):
        colour = gradient_row_colour(stops, y, CANVAS)
        row = bytearray(colour * CANVAS)
        my = y - offset
        if 0 <= my < mark_h:
            # Only the mark's own columns need per-pixel work.
            base = my * mark_stride
            for mx in range(mark_w):
                r, g, b, a = mark[base + mx * 4:base + mx * 4 + 4]
                if a == 0:
                    continue
                at = (offset + mx) * 3
                if a == 255:
                    row[at:at + 3] = bytes((r, g, b))
                else:
                    inv = 255 - a
                    row[at] = (r * a + row[at] * inv + 127) // 255
                    row[at + 1] = (g * a + row[at + 1] * inv + 127) // 255
                    row[at + 2] = (b * a + row[at + 2] * inv + 127) // 255
        rows.append(bytes(row))

    size = write_png_rgb(OUT, CANVAS, CANVAS, rows)
    print('build-ios-splash: wrote %s' % os.path.relpath(OUT, ROOT))
    print('  canvas      %dx%d, %.1f KB' % (CANVAS, CANVAS, size / 1024))
    print('  stops       %s' % ' '.join('#%02X%02X%02X' % s for s in stops))
    print('  mark        %dpx at native size, centred' % mark_w)
    print('  MARK_FRACTION for animated-icon.tsx: %d / %d' % (mark_w, CANVAS))


if __name__ == '__main__':
    main()
