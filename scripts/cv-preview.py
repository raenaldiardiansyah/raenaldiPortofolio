# Renders every page of each CV PDF to a small WebP, so the download dialog can show what the file holds
# before it is saved, the way a print preview does. Also writes the page count and file size per language.
# Run by scripts/build-cv.ts as: python scripts/cv-preview.py en=public/cv/...EN.pdf id=public/cv/...ID.pdf
import json
import os
import sys

import pymupdf
from PIL import Image

out = {}
for arg in sys.argv[1:]:
    lang, pdf = arg.split("=", 1)
    doc = pymupdf.open(pdf)
    assert doc.page_count > 0, f"{pdf} has no pages"
    pages = []
    for i, page in enumerate(doc):
        pix = page.get_pixmap(dpi=96)  # A4 at 96 dpi is 794 px wide: sharp at the dialog's size on a 2x screen
        src = f"/cv/preview-{lang}-{i + 1}.webp"
        Image.frombytes("RGB", (pix.width, pix.height), pix.samples).save(f"public{src}", quality=80)
        pages.append(src)
    out[lang] = {"pages": pages, "width": pix.width, "height": pix.height, "bytes": os.path.getsize(pdf)}

with open("src/data/cv-pages.json", "w", encoding="utf-8") as f:
    json.dump(out, f, indent=2)
    f.write("\n")
print({lang: len(v["pages"]) for lang, v in out.items()})
