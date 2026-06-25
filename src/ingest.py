import json
from pathlib import Path

from pypdf import PdfReader

from chunking import chunk_text
from config import CHUNK_OVERLAP, CHUNK_SIZE, CHUNKS_PATH, DOCUMENTS_DIR, PROCESSED_DIR


def read_txt(path: Path) -> list[dict]:
    text = path.read_text(encoding="utf-8", errors="ignore")
    return [{"page": None, "text": text}]


def read_pdf(path: Path) -> list[dict]:
    reader = PdfReader(path)
    pages = []
    for index, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        pages.append({"page": index, "text": text})
    return pages


def load_document(path: Path) -> list[dict]:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        return read_pdf(path)
    if suffix in {".txt", ".md"}:
        return read_txt(path)
    return []


def main() -> None:
    PROCESSED_DIR.mkdir(exist_ok=True)
    records = []

    for path in sorted(DOCUMENTS_DIR.glob("*")):
        if not path.is_file():
            continue

        pages = load_document(path)
        for page in pages:
            chunks = chunk_text(page["text"], CHUNK_SIZE, CHUNK_OVERLAP)
            for chunk_index, chunk in enumerate(chunks):
                records.append(
                    {
                        "id": f"{path.stem}-{page['page'] or 0}-{chunk_index}",
                        "source": path.name,
                        "page": page["page"],
                        "chunk_index": chunk_index,
                        "text": chunk,
                    }
                )

    CHUNKS_PATH.write_text(json.dumps(records, indent=2), encoding="utf-8")
    print(f"Saved {len(records)} chunks to {CHUNKS_PATH}")


if __name__ == "__main__":
    main()
