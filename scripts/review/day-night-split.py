"""Diagonal day/night split for covers (EP009 cover B).

Usage: python3 -I scripts/review/day-night-split.py <day.png> <night.png> <out.png> [topX] [bottomX]
topX / bottomX are fractions of the width where the split line meets the top and bottom edges
(night on the right). Default 0.62 / 0.38 = the approved Stage 1 9:16 cover. Needs Pillow.
"""
import sys
from PIL import Image, ImageDraw

day = Image.open(sys.argv[1]).convert("RGB")
night = Image.open(sys.argv[2]).convert("RGB")
top = float(sys.argv[4]) if len(sys.argv) > 4 else 0.62
bottom = float(sys.argv[5]) if len(sys.argv) > 5 else 0.38
w, h = day.size
mask = Image.new("L", (w, h), 0)
ImageDraw.Draw(mask).polygon([(int(w * top), 0), (w, 0), (w, h), (int(w * bottom), h)], fill=255)
out = Image.composite(night, day, mask)
line_w = max(4, round(min(w, h) / 135))  # 8 px at 1080
ImageDraw.Draw(out).line([(int(w * top), 0), (int(w * bottom), h)], fill=(251, 191, 36), width=line_w)
out.save(sys.argv[3])
print(sys.argv[3], out.size)
