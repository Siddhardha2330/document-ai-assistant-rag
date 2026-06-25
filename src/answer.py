import argparse

from retrieve import retrieve


def main() -> None:
    parser = argparse.ArgumentParser(description="Answer from retrieved document chunks.")
    parser.add_argument("question", help="Question to answer.")
    parser.add_argument("--top-k", type=int, default=3)
    args = parser.parse_args()

    rows = retrieve(args.question, args.top_k)
    print("Question")
    print(args.question)

    print("\nRetrieved context")
    for index, row in enumerate(rows, start=1):
        metadata = row["metadata"]
        print(f"\n[{index}] {metadata['source']} page {metadata['page']}")
        print(row["text"][:1000])

    print("\nDraft answer")
    print(
        "For this first version, review the retrieved context above and write the answer from it. "
        "Next we will connect an LLM so this step becomes automatic with citations."
    )


if __name__ == "__main__":
    main()
