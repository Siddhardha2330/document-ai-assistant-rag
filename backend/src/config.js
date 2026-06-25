import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const projectRoot = path.resolve(__dirname, "..", "..");

dotenv.config({ path: path.join(projectRoot, ".env") });

function getConfiguredKey(value) {
  return value && !value.startsWith("your_") ? value : undefined;
}

export const config = {
  port: Number(process.env.PORT || 5050),
  groqApiKey: getConfiguredKey(process.env.GROQ_API_KEY),
  openRouterApiKey: getConfiguredKey(process.env.OPENROUTER_API_KEY),
  answerProvider: getConfiguredKey(process.env.GROQ_API_KEY) ? "groq" : "openrouter",
  answerModel: getConfiguredKey(process.env.GROQ_API_KEY)
    ? process.env.GROQ_MODEL || "llama-3.1-8b-instant"
    : process.env.OPENROUTER_MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free",
  embeddingModel: "Xenova/all-MiniLM-L6-v2 (local)",
  maxOutputTokens: Number(process.env.MAX_OUTPUT_TOKENS || 1200),
  minSimilarity: Number(process.env.MIN_SIMILARITY || 0.18),
  historyLimit: Number(process.env.HISTORY_LIMIT || 6),
  documentsDir: path.join(projectRoot, "data", "documents"),
  processedDir: path.join(projectRoot, "data", "processed"),
  indexPath: path.join(projectRoot, "data", "processed", "node_index.json")
};
