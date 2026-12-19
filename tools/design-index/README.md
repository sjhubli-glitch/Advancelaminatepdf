# Design index for "Find a design from a photo"

Builds `match/designs.json` and `match/thumbs/` from the catalogue PDFs.

1. Render pages: `pdftoppm -r 100 -png catalogue/<name>.pdf <work>/pages/<name>` for every catalogue
2. `python3 scan.py` – finds swatch rectangles and reads the code under each (tesseract)
3. `python3 scan2.py` – re-reads labels at 300 dpi
4. `python3 build.py` – picks one swatch per code, writes thumbnails and meta.json
5. Serve the site on port 8765 and run `node features.js` – computes matching features with
   `match/features.js` in a browser, so they are identical to what the website computes

Scripts use paths under a scratch folder; adjust `D` / paths before running again.
Codes come from OCR, so some may be misread: the site links every result to its catalogue page.
