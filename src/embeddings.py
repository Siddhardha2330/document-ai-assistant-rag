import json

import chromadb
from sentence_transformers import SentenceTransformer

from config import CHUNKS_PATH, COLLECTION_NAME, EMBEDDING_MODEL_NAME, VECTOR_STORE_DIR


def main() -> None:
    chunks = json.loads(CHUNKS_PATH.read_text(encoding="utf-8"))
    if not chunks:
        raise SystemExit("No chunks found. Add documents and run src\\ingest.py first.")

    model = SentenceTransformer(EMBEDDING_MODEL_NAME)
    texts = [chunk["text"] for chunk in chunks]
    embeddings = model.encode(texts, normalize_embeddings=True).tolist()

    client = chromadb.PersistentClient(path=str(VECTOR_STORE_DIR))
    collection = client.get_or_create_collection(COLLECTION_NAME)

    collection.upsert(
        ids=[chunk["id"] for chunk in chunks],
        embeddings=embeddings,
        documents=texts,
        metadatas=[
            {
                "source": chunk["source"],
                "page": chunk["page"] or 0,
                "chunk_index": chunk["chunk_index"],
            }
            for chunk in chunks
        ],
    )

    print(f"Stored {len(chunks)} chunks in vector store: {VECTOR_STORE_DIR}")


if __name__ == "__main__":
    main()
