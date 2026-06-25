# Document AI Assistant - Retrieval Augmented Generation

A full-stack Retrieval Augmented Generation (RAG) application for asking questions about uploaded PDFs, text files, and Markdown files.

This project was built to understand how document AI systems work beyond a simple chatbot. Instead of asking a language model to answer from memory, the system first retrieves relevant document chunks and then asks the language model to answer using only that retrieved context.

## Problem Statement

Large documents are difficult to search manually, and normal chatbots can produce unsupported answers when they are not grounded in the user's files. A document assistant should answer from uploaded documents, show the evidence used, and avoid answering when the document does not contain enough relevant information.

The main idea:

```text
document -> page text -> overlapping chunks -> local embeddings -> vector search -> confidence check -> LLM answer with citations
```

## Features

- Upload PDF, TXT, or Markdown documents.
- Extract PDF text with page numbers.
- Split documents into overlapping chunks so answers do not lose nearby context.
- Create local embeddings with `Xenova/all-MiniLM-L6-v2`.
- Store the vector index locally in JSON.
- Retrieve the most similar chunks using cosine similarity.
- Block weak answers when retrieved evidence is not relevant enough.
- Generate answers using Groq first, with OpenRouter as an optional fallback.
- Support follow-up questions by rewriting them into complete search queries.
- Show source chunks, page numbers, match scores, and chat history in the UI.

## System Architecture

```text
Frontend: React + Vite
Backend: Node.js + Express
Parsing: pdf-parse
Embeddings: Xenova Transformers MiniLM
LLM Provider: Groq first, OpenRouter fallback
Storage: local JSON vector index
```

## Folder Structure

```text
backend/                 Express API for upload, indexing, retrieval, and answers
backend/src/config.js    Environment config and model/provider selection
backend/src/documents.js PDF/TXT/MD text loading with page metadata
backend/src/chunking.js  Overlapping chunk creation
backend/src/vectorStore.js Local MiniLM embeddings and cosine search
backend/src/rag.js       Follow-up rewriting, retrieval guard, and LLM answering
frontend/                React + Vite frontend
data/documents/          Uploaded documents
data/processed/          Generated local vector index
src/                     Earlier Python learning pipeline
app/                     Earlier Streamlit learning app
tests/                   Evaluation prompts / experiments
```

## Methodology

### 1. Document Parsing

PDF files are parsed with `pdf-parse`. The backend keeps page metadata so that retrieved evidence can be displayed with source and page information.

```text
Source: document.pdf, page 2, chunk 5
```

TXT and Markdown files are treated as plain text documents.

### 2. Chunking

Documents are split into smaller overlapping chunks.

Why chunking is needed:

- Full documents can be too large for model context windows.
- Smaller chunks make retrieval more focused.
- Overlap helps preserve meaning that crosses chunk boundaries.

### 3. Embeddings

Each chunk is converted into a numeric vector using the local MiniLM embedding model.

An embedding does not store the original words directly. It stores a learned numeric representation of the chunk's meaning. Similar questions and chunks should produce vectors that are close to each other in embedding space.

### 4. Semantic Retrieval

When the user asks a question, the backend embeds the question and compares it with stored chunk embeddings.

```text
question -> question embedding -> compare with chunk embeddings -> retrieve top matches
```

Only the most relevant chunks are sent to the answer model.

### 5. Confidence Guard

The app checks the best retrieval score before answering. If the retrieved context is too weak, the app responds that it could not find enough relevant information in the indexed documents.

This reduces hallucination and makes the app safer for document-based question answering.

### 6. Follow-up Questions

Follow-up questions such as:

```text
Explain that more simply.
```

are rewritten into complete document-search questions using recent chat history. This allows the retrieval system to understand what "that" refers to before searching the vector index.

## Setup

```powershell
cd D:\document-ai-assistant
copy .env.example .env
npm install
npm run install:all
```

Edit `D:\document-ai-assistant\.env`:

```text
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant

OPENROUTER_API_KEY=your_openrouter_api_key_here
OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free

MAX_OUTPUT_TOKENS=1200
MIN_SIMILARITY=0.18
HISTORY_LIMIT=6
PORT=5050
```

Only one answer provider is required. If `GROQ_API_KEY` is present, the backend uses Groq. Otherwise it uses OpenRouter.

## Run

```powershell
cd D:\document-ai-assistant
npm run dev
```

Open:

```text
http://localhost:5173
```

If port `5050` is already in use, stop the old backend process or change `PORT` in `.env`.

## How To Use

1. Open the app.
2. Upload a PDF, TXT, or Markdown file.
3. Click `Build / update index`.
4. Ask a question.
5. Ask a follow-up question like `Explain that more simply`.
6. Check the evidence panel below the answer.

## Main Flow

```text
Upload
  -> backend saves document
  -> pdf-parse extracts text and page numbers
  -> chunkText creates overlapping chunks
  -> MiniLM converts each chunk into a vector
  -> local JSON index stores chunks + vectors
  -> user question becomes a query vector
  -> cosine similarity finds best chunks
  -> confidence threshold rejects weak matches
  -> LLM receives only retrieved context
  -> answer is returned with citations
```

## Findings

The most important finding from this project is that answer quality depends strongly on retrieval quality. If retrieved chunks are weak or unrelated, a language model may still produce confident text. Adding a confidence threshold, citations, and visible source chunks makes the system easier to debug and more trustworthy.

The project also shows that embeddings are context-aware at the chunk level. The system does not understand the entire document at once; it retrieves the most relevant chunks and gives those chunks to the language model.

## Concepts Demonstrated

This project demonstrates:

```text
document parsing
chunking
overlap
embeddings
semantic search
cosine similarity
retrieval confidence
RAG prompting
citations
chat history
follow-up query rewriting
frontend/backend integration
```

## Backend API

```text
GET  /api/health      Check backend, provider, model, and key status
GET  /api/documents   List uploaded documents
POST /api/upload      Upload one document
POST /api/index       Build or update local vector index
POST /api/retrieve    Return matching chunks only
POST /api/ask         Return grounded answer + source evidence
```

## Limitations

- Scanned image PDFs need OCR before this app can read them.
- The local JSON index is good for portfolio-sized projects, not millions of documents.
- The similarity threshold may need tuning for a new document collection.
- Citations are grounded in retrieved chunks, but this is not a legal or medical verification system.

## Future Improvements

- Add OCR support for scanned PDFs.
- Replace JSON storage with a vector database for larger collections.
- Add a reranker to improve retrieval quality.
- Add evaluation questions and retrieval accuracy tracking.
- Add user authentication and document-level access control.
