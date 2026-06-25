import fs from "node:fs/promises";
import path from "node:path";
import pdfParse from "pdf-parse";
import { chunkText } from "./chunking.js";
import { config } from "./config.js";

export async function ensureProjectDirs() {
  await fs.mkdir(config.documentsDir, { recursive: true });
  await fs.mkdir(config.processedDir, { recursive: true });
}

export async function listDocuments() {
  await ensureProjectDirs();
  const entries = await fs.readdir(config.documentsDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();
}

async function readDocumentPages(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".pdf") {
    const buffer = await fs.readFile(filePath);
    const parsed = await pdfParse(buffer, {
      pagerender: async (pageData) => {
        const textContent = await pageData.getTextContent({ normalizeWhitespace: true });
        return `${textContent.items.map((item) => item.str).join(" ")}\f`;
      }
    });
    return parsed.text
      .split("\f")
      .map((text) => text.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .map((text, index) => ({ text, page: index + 1 }));
  }

  if ([".txt", ".md"].includes(extension)) {
    return [{ text: await fs.readFile(filePath, "utf8"), page: null }];
  }

  return [];
}

export async function loadChunks() {
  await ensureProjectDirs();
  const documentNames = await listDocuments();
  const chunks = [];

  for (const documentName of documentNames) {
    const filePath = path.join(config.documentsDir, documentName);
    const pages = await readDocumentPages(filePath);
    let chunkIndex = 0;

    pages.forEach(({ text, page }) => {
      chunkText(text).forEach((chunk) => {
        chunks.push({
          id: `${documentName}-${chunkIndex}`,
          source: documentName,
          chunkIndex,
          page,
          text: chunk
        });
        chunkIndex += 1;
      });
    });
  }

  return chunks;
}
