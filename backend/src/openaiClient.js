import OpenAI from "openai";
import { config } from "./config.js";

export function getAnswerClient() {
  const isGroq = config.answerProvider === "groq";
  const apiKey = isGroq ? config.groqApiKey : config.openRouterApiKey;

  if (!apiKey) {
    throw new Error(`${isGroq ? "GROQ_API_KEY" : "OPENROUTER_API_KEY"} is missing. Add it to D:\\document-ai-assistant\\.env`);
  }

  return new OpenAI({
    apiKey,
    baseURL: isGroq ? "https://api.groq.com/openai/v1" : "https://openrouter.ai/api/v1",
    timeout: 60000,
    maxRetries: 0,
    defaultHeaders: isGroq
      ? undefined
      : {
          "HTTP-Referer": "http://localhost:5173",
          "X-Title": "Document AI Assistant"
        }
  });
}
