"""Extract text from PDFs (sorted reading order) into <outdir>/<stem>.txt; report pages and image-only pages."""
import sys, pathlib, fitz
out = pathlib.Path(sys.argv[1])
for p in map(pathlib.Path, sys.argv[2:]):
    doc = fitz.open(p)
    pages = [pg.get_text(sort=True) for pg in doc]
    empty = [i + 1 for i, t in enumerate(pages) if len(t.strip()) < 20]
    (out / f"{p.stem}.txt").write_text("\n".join(f"--- p{i+1} ---\n{t}" for i, t in enumerate(pages)))
    print(f"{p.name}\t{len(doc)}p\t{sum(map(len, pages))}ch\tlow-text pages: {empty or '-'}")
