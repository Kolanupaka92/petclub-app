# Marketing print materials

Scripts that generate the PDFs served from `public/`. They live here, not in
`public/`, so the scripts and source photos are not downloadable from the app.

| Script | Output |
|---|---|
| `brochure.py` | `public/PETclub-Brochure.pdf` |
| `business-cards.py` | `public/PETclub-Business-Cards.pdf` |
| `pricing.py` | `public/PETclub-Pricing.pdf` |
| `pricing-brochure.py` | `public/petclub-pricing-brochure.pdf` |
| `engineering-guide.py` | `marketing/out/petclub-engineering-guide.pdf` (internal, not committed) |

Run from the repo root, e.g. `python3 marketing/brochure.py` (needs `reportlab`).
Photos are in `assets/`. The PDF names stay as they are because printed cards
and shared links may point to them.
Fonts are loaded from `C:/Windows/Fonts` (Arial); on macOS point them at `/System/Library/Fonts/Supplemental/Arial*.ttf`.
