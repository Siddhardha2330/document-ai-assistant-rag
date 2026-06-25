import sys
from pathlib import Path

import streamlit as st


PROJECT_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = PROJECT_ROOT / "src"
sys.path.append(str(SRC_DIR))

from retrieve import retrieve  # noqa: E402


st.set_page_config(page_title="Document AI Assistant", layout="wide")
st.title("Document AI Assistant")

question = st.text_input("Ask a question about your documents")
top_k = st.slider("Number of chunks to retrieve", min_value=1, max_value=8, value=3)

if st.button("Search") and question:
    rows = retrieve(question, top_k)
    for index, row in enumerate(rows, start=1):
        metadata = row["metadata"]
        with st.expander(f"Result {index}: {metadata['source']} page {metadata['page']}"):
            st.write(row["text"])
            st.caption(f"Distance: {row['distance']:.4f}")
