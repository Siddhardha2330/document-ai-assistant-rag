import fs from "node:fs/promises";
import { pipeline } from "@xenova/transformers";
import { config } from "./config.js";
import { loadChunks } from "./documents.js";

let embedder;

async function getEmbedder() {
  if (!embedder) {
    embedder = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  }

  return embedder;
}

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let index = 0; index < a.length; index += 1) {
    dot += a[index] * b[index];
    normA += a[index] * a[index];
    normB += b[index] * b[index];
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function embedTexts(texts) {
  if (texts.length === 0) return [];
  const model = await getEmbedder();
  return Promise.all(
    texts.map(async (text) => {
      const output = await model(text, { pooling: "mean", normalize: true });
      return Array.from(output.data);
    })
  );
}

export async function buildIndex() {
  const chunks = await loadChunks();
  if (chunks.length === 0) {
    await fs.writeFile(config.indexPath, JSON.stringify({ chunks: [] }, null, 2));
    return { chunkCount: 0 };
  }

  const previousChunks = await loadIndex();
  const previousById = new Map(previousChunks.map((chunk) => [chunk.id, chunk]));
  const chunksToEmbed = chunks.filter((chunk) => previousById.get(chunk.id)?.text !== chunk.text);
  const newEmbeddings = await embedTexts(chunksToEmbed.map((chunk) => chunk.text));
  const newEmbeddingById = new Map(chunksToEmbed.map((chunk, index) => [chunk.id, newEmbeddings[index]]));
  const indexedChunks = chunks.map((chunk) => ({
    ...chunk,
    embedding: newEmbeddingById.get(chunk.id) || previousById.get(chunk.id).embedding
  }));

  await fs.mkdir(config.processedDir, { recursive: true });
  await fs.writeFile(config.indexPath, JSON.stringify({ chunks: indexedChunks }, null, 2));

  return {
    chunkCount: indexedChunks.length,
    embeddedCount: chunksToEmbed.length,
    reusedCount: indexedChunks.length - chunksToEmbed.length
  };
}

export async function loadIndex() {
  try {
    const raw = await fs.readFile(config.indexPath, "utf8");
    return JSON.parse(raw).chunks || [];
  } catch {
    return [];
  }
}

export async function retrieve(question, topK = 4) {
  const chunks = await loadIndex();
  if (chunks.length === 0) return [];

  const [questionEmbedding] = await embedTexts([question]);
  return chunks
    .map((chunk) => ({
      id: chunk.id,
      source: chunk.source,
      chunkIndex: chunk.chunkIndex,
      page: chunk.page,
      text: chunk.text,
      score: cosineSimilarity(questionEmbedding, chunk.embedding)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
