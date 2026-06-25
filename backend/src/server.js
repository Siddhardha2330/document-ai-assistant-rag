import path from "node:path";
import cors from "cors";
import express from "express";
import multer from "multer";
import { config } from "./config.js";
import { ensureProjectDirs, listDocuments } from "./documents.js";
import { answerQuestion } from "./rag.js";
import { buildIndex, retrieve } from "./vectorStore.js";

await ensureProjectDirs();

const app = express();
const upload = multer({
  storage: multer.diskStorage({
    destination: config.documentsDir,
    filename: (_request, file, callback) => {
      callback(null, file.originalname.replace(/[^\w.\- ()]/g, "_"));
    }
  })
});

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    answerProvider: config.answerProvider,
    answerModel: config.answerModel,
    embeddingModel: config.embeddingModel,
    hasApiKey: Boolean(config.groqApiKey || config.openRouterApiKey)
  });
});

app.get("/api/documents", async (_request, response, next) => {
  try {
    response.json({ documents: await listDocuments() });
  } catch (error) {
    next(error);
  }
});

app.post("/api/upload", upload.single("file"), async (request, response) => {
  if (!request.file) return response.status(400).json({ error: "Choose a PDF, TXT, or Markdown file first." });
  response.json({
    filename: request.file?.filename,
    path: request.file ? path.join(config.documentsDir, request.file.filename) : null
  });
});

app.post("/api/index", async (_request, response, next) => {
  try {
    response.json(await buildIndex());
  } catch (error) {
    next(error);
  }
});

app.post("/api/retrieve", async (request, response, next) => {
  try {
    const { question, topK = 4 } = request.body;
    response.json({ sources: await retrieve(question, topK) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/ask", async (request, response, next) => {
  try {
    const { question, topK = 4, history = [] } = request.body;
    if (!question?.trim()) return response.status(400).json({ error: "Enter a question first." });
    response.json(await answerQuestion(question.trim(), topK, Array.isArray(history) ? history : []));
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({
    error: error.message || "Internal server error"
  });
});

app.listen(config.port, () => {
  console.log(`Document AI backend running on http://localhost:${config.port}`);
});
