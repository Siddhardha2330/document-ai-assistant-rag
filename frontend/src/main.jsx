import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const API_BASE = "http://localhost:5050/api";

function SourceList({ sources }) {
  if (!sources?.length) return null;

  return (
    <div className="sources">
      <p className="sources-title">Evidence used</p>
      {sources.map((source, index) => (
        <details key={source.id} open={index === 0}>
          <summary>
            [{index + 1}] {source.source}{source.page ? `, page ${source.page}` : ""} <span>match {source.score.toFixed(2)}</span>
          </summary>
          <p>{source.text}</p>
        </details>
      ))}
    </div>
  );
}

function App() {
  const [health, setHealth] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [file, setFile] = useState(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [busyAction, setBusyAction] = useState("");
  const [status, setStatus] = useState("Ready to index documents and answer questions.");

  const isBusy = Boolean(busyAction);

  async function refreshDocuments() {
    const response = await fetch(`${API_BASE}/documents`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load documents.");
    setDocuments(data.documents);
  }

  async function refreshHealth() {
    const response = await fetch(`${API_BASE}/health`);
    const data = await response.json();
    if (!response.ok) throw new Error("Backend is not available.");
    setHealth(data);
  }

  useEffect(() => {
    refreshHealth().catch(() => setHealth({ ok: false }));
    refreshDocuments().catch(() => {});
  }, []);

  async function uploadDocument() {
    if (!file) return;
    setBusyAction("upload");
    setStatus("Uploading document...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`${API_BASE}/upload`, { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Upload failed.");
      setFile(null);
      await refreshDocuments();
      setStatus(`${data.filename} uploaded. Build the index to make it searchable.`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusyAction("");
    }
  }

  async function rebuildIndex() {
    setBusyAction("index");
    setStatus("Extracting text, preserving page citations, and creating local embeddings...");

    try {
      const response = await fetch(`${API_BASE}/index`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Indexing failed.");
      setStatus(`Index ready: ${data.chunkCount} chunks (${data.embeddedCount} new, ${data.reusedCount} reused).`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusyAction("");
    }
  }

  async function askQuestion() {
    const userQuestion = question.trim();
    if (!userQuestion || isBusy) return;

    const history = messages.map(({ role, content }) => ({ role, content }));
    const userMessage = { id: crypto.randomUUID(), role: "user", content: userQuestion };
    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setBusyAction("answer");
    setStatus(history.length ? "Resolving the follow-up question, retrieving evidence, and writing an answer..." : "Retrieving document evidence and writing an answer...");

    try {
      const response = await fetch(`${API_BASE}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: userQuestion, topK: 4, history })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Answer failed.");

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.answer,
          sources: data.sources,
          found: data.found,
          confidence: data.confidence,
          queryUsed: data.queryUsed,
          wasRewritten: data.queryUsed !== userQuestion
        }
      ]);
      setStatus(data.found ? "Answer grounded in retrieved document evidence." : "No reliable document evidence was found for that question.");
    } catch (error) {
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "assistant", content: `I could not complete that request: ${error.message}`, sources: [], found: false }
      ]);
      setStatus(error.message);
    } finally {
      setBusyAction("");
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">DA</span>
          <div><strong>Document AI</strong><small>Grounded RAG assistant</small></div>
        </div>

        <section className="side-section">
          <p className="label">Knowledge base</p>
          <input id="file-input" type="file" accept=".pdf,.txt,.md" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          <label className="file-picker" htmlFor="file-input">{file ? file.name : "Choose document"}</label>
          <button className="primary full" disabled={!file || isBusy} onClick={uploadDocument}>{busyAction === "upload" ? "Uploading..." : "Upload"}</button>
          <button className="secondary full" disabled={isBusy || documents.length === 0} onClick={rebuildIndex}>{busyAction === "index" ? "Building index..." : "Build / update index"}</button>
        </section>

        <section className="side-section document-list">
          <p className="label">Indexed documents</p>
          {documents.length ? documents.map((document) => <div className="document-pill" key={document}>{document}</div>) : <p className="muted">No files uploaded yet.</p>}
        </section>

        <section className="side-section model-card">
          <p className="label">System status</p>
          <p className={health?.ok ? "online" : "offline"}>{health?.ok ? "Connected" : "Backend unavailable"}</p>
          {health?.ok && <p className="muted">{health.answerProvider}: {health.answerModel}<br />Local embeddings enabled</p>}
        </section>
      </aside>

      <section className="workspace">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">Evidence-first document chat</p>
            <h1>Ask your documents</h1>
          </div>
          <button className="clear-button" disabled={!messages.length || isBusy} onClick={() => { setMessages([]); setStatus("Conversation cleared. Your document index remains available."); }}>Clear chat</button>
        </header>

        <div className="workflow" aria-label="RAG workflow">
          <span>1. Retrieve</span><i /> <span>2. Check confidence</span><i /> <span>3. Answer with sources</span>
        </div>

        <section className="chat-window">
          {messages.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">?</div>
              <h2>Start with a document question</h2>
              <p>Upload a PDF, build its index, then ask for an explanation, summary, comparison, or definition.</p>
              <div className="suggestions">
                <button onClick={() => setQuestion("Summarize the main ideas in this document.")}>Summarize the document</button>
                <button onClick={() => setQuestion("Explain the most important concept simply.")}>Explain simply</button>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <article className={`message ${message.role}`} key={message.id}>
                <div className="message-role">{message.role === "user" ? "You" : "Document AI"}</div>
                <div className="message-content">{message.content}</div>
                {message.role === "assistant" && message.wasRewritten && <p className="query-note">Follow-up search understood as: {message.queryUsed}</p>}
                <SourceList sources={message.sources} />
              </article>
            ))
          )}
        </section>

        <footer className="composer">
          <textarea value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); askQuestion(); } }} rows={3} placeholder="Ask a question about your indexed documents..." disabled={isBusy} />
          <div className="composer-footer">
            <p>{status}</p>
            <button className="primary" disabled={!question.trim() || isBusy} onClick={askQuestion}>{busyAction === "answer" ? "Thinking..." : "Send question"}</button>
          </div>
        </footer>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
