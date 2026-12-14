"""Check PDF page text, in-document link destinations and render optional contact sheets."""
import argparse
import json
import re
from contextlib import closing
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent.parent


def inspect(path, contact_sheets):
    reader = PdfReader(path)
    if reader.is_encrypted or not reader.outline or len(reader.pages) < 3:
        raise ValueError(f"{path.name}: índice ausente o ejemplar incompleto")
    links = 0
    for number, page in enumerate(reader.pages, 1):
        text = re.sub(r"\s+", " ", page.extract_text()).strip()
        if len(text) < 115:
            raise ValueError(f"{path.name}, página {number}: revisar página casi vacía")
        if not re.search(rf"\b{number}\s*/\s*{len(reader.pages)}\b", text):
            raise ValueError(f"{path.name}, página {number}: revisar numeración")
        for reference in page.get("/Annots", []):
            annotation = reference.get_object()
            if annotation.get("/Subtype") != "/Link":
                continue
            action = annotation.get("/A", {})
            destination = annotation.get("/Dest") or action.get("/D")
            if isinstance(destination, str) and destination not in reader.named_destinations:
                raise ValueError(f"{path.name}, página {number}: destino ausente {destination}")
            if destination:
                links += 1
    if not links:
        raise ValueError(f"{path.name}: índice sin enlaces internos")
    if contact_sheets:
        render(path, contact_sheets)
    return {"archivo": path.name, "paginas": len(reader.pages), "enlacesInternos": links}


def render(path, folder):
    from PIL import Image, ImageDraw
    from pypdfium2 import PdfDocument

    with PdfDocument(path) as pdf:
        for start in range(0, len(pdf), 42):
            end = min(start + 42, len(pdf))
            sheet = Image.new("RGB", (7 * 136, ((end - start + 6) // 7) * 185), "#ece5e0")
            draw = ImageDraw.Draw(sheet)
            for number in range(start, end):
                with closing(pdf[number]) as page:
                    with closing(page.render(scale=0.19)) as bitmap:
                        rendered = bitmap.to_pil()
                        x, y = ((number - start) % 7) * 136 + 10, ((number - start) // 7) * 185 + 7
                        sheet.paste(rendered, (x, y))
                        draw.text((x + 2, y + 161), str(number + 1), fill="#2d2925")
            sheet.save(folder / f"{path.stem}-{start + 1:03}.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--contact-sheets", type=Path)
    args = parser.parse_args()
    if args.contact_sheets:
        args.contact_sheets.mkdir(parents=True, exist_ok=True)
    files = sorted((ROOT / "apps/web/public/ayuda/manuales").glob("*.pdf"))
    if not files:
        raise ValueError("Generá los manuales antes de comprobarlos.")
    print(json.dumps([inspect(path, args.contact_sheets) for path in files], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
