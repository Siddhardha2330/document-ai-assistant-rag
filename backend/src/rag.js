import { config } from "./config.js";
import { getAnswerClient } from "./openaiClient.js";
import { retrieve } from "./vectorStore.js";

function buildContext(sources) {
  return sources
    .map((source, index) => {
      const page = source.page ? `, page ${source.page}` : "";
      return `[${index + 1}] Source: ${source.source}${page}, chunk ${source.chunkIndex}\n${source.text}`;
    })
    .join("\n\n");
}

function formatHistory(history) {
  return history
    .slice(-config.historyLimit)
    .map((message) => `${message.role === "assistant" ? "Assistant" : "User"}: ${message.content}`)
    .join("\n");
}

async function rewriteFollowUp(question, history, client) {
  if (!history.length) return question;

  const response = await client.chat.completions.create({
    model: config.answerModel,
    max_tokens: 100,
    temperature: 0,
    messages: [
      {
        role: "system",
        content: "Rewrite the latest user question as one complete natural-language document-search question. Resolve pronouns using the conversation. Return only a full question, with no labels, tags, markdown, or colon notation."
      },
      { role: "user", content: `${formatHistory(history)}\nUser: ${question}` }
    ]
  });

  const rewritten = response.choices?.[0]?.message?.content?.trim();
  if (!rewritten || rewritten.length < 12 || rewritten.includes(":")) {
    const previousQuestion = [...history].reverse().find((message) => message.role === "user")?.content;
    return previousQuestion ? `${question} Previous topic: ${previousQuestion}` : question;
  }

  return rewritten;
}

export async function answerQuestion(question, topK = 4, history = []) {
  const client = getAnswerClient();
  const queryUsed = await rewriteFollowUp(question, history, client);
  const sources = await retrieve(queryUsed, topK);

  const confidence = sources[0]?.score || 0;
  if (sources.length === 0 || confidence < config.minSimilarity) {
    return {
      answer: "I could not find enough relevant information in the indexed documents to answer that reliably.",
      sources,
      found: false,
      confidence,
      queryUsed
    };
  }

  const context = buildContext(sources);

  let response;
  try {
    response = await client.chat.completions.create({
      model: config.answerModel,
      max_tokens: config.maxOutputTokens,
      messages: [
        {
          role: "system",
          content:
            "You are a careful document AI assistant. Answer only from the provided context. " +
            "If the context is insufficient, say you do not know from the documents. " +
            "Cite every factual claim inline using [1], [2], etc. Keep answers concise and useful."
        },
        {
          role: "user",
          content: `Recent conversation:\n${formatHistory(history) || "None"}\n\nContext:\n${context}\n\nQuestion:\n${question}`
        }
      ]
    });
  } catch (error) {
    if (error.name === "APIConnectionTimeoutError") {
      throw new Error("The answer model did not respond within 60 seconds. Try again later or choose a faster model.");
    }

    throw error;
  }

  const answer = response.choices?.[0]?.message?.content;
  if (!answer) {
    const providerMessage = response.error?.message || response.message;
    throw new Error(providerMessage || "The answer provider returned no answer text.");
  }

  return {
    answer,
    sources,
    found: true,
    confidence,
    queryUsed
  };
}
