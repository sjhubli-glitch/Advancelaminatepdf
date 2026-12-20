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

## Designs from advancelam.com (`website/`)

Codes missing from the PDFs are added from the public product list on advancelam.com
(WordPress REST API: `/wp-json/wp/v2/product` and `/wp-json/wp/v2/product_cat`).

1. Download the product and category lists into the scratch `web/` folder (`wp/product*.json`, `cats.json`)
2. `python3 parse.py` – reads code and name from each product title
3. `python3 plan.py` – finds codes that are not in `designs.json`, maps them to a catalogue, and collects better names for existing codes
4. `python3 fetch.py` – downloads the 300×300 product photos and makes thumbnails `w0000.jpg…`
5. `python3 merge.py` then `node feat.js` (site served on port 8765) – writes the new entries into `designs.json`

Website entries have `page: null` and a `url` to the product page; entries without a photo have no `f`
and appear only in code search.
