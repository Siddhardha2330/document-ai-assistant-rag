import argparse

import chromadb
from sentence_transformers import SentenceTransformer

from config import COLLECTION_NAME, EMBEDDING_MODEL_NAME, VECTOR_STORE_DIR


def retrieve(question: str, top_k: int = 5) -> list[dict]:
    model = SentenceTransformer(EMBEDDING_MODEL_NAME)
    query_embedding = model.encode([question], normalize_embeddings=True).tolist()[0]

    client = chromadb.PersistentClient(path=str(VECTOR_STORE_DIR))
    collection = client.get_or_create_collection(COLLECTION_NAME)
    results = collection.query(query_embeddings=[query_embedding], n_results=top_k)

    rows = []
    for index, document in enumerate(results["documents"][0]):
        metadata = results["metadatas"][0][index]
        distance = results["distances"][0][index]
        rows.append({"text": document, "metadata": metadata, "distance": distance})
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description="Retrieve relevant chunks for a question.")
    parser.add_argument("question", help="Question to search for.")
    parser.add_argument("--top-k", type=int, default=5)
    args = parser.parse_args()

    rows = retrieve(args.question, args.top_k)
    for index, row in enumerate(rows, start=1):
        metadata = row["metadata"]
        print(f"\nResult {index}")
        print(f"Source: {metadata['source']} | Page: {metadata['page']} | Distance: {row['distance']:.4f}")
        print(row["text"][:800])


if __name__ == "__main__":
    main()
