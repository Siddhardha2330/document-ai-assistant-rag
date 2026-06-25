export function chunkText(text, chunkSize = 1200, overlap = 200) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  const chunks = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const sentenceEnd = Math.max(
        cleaned.lastIndexOf(". ", end),
        cleaned.lastIndexOf("? ", end),
        cleaned.lastIndexOf("! ", end)
      );
      if (sentenceEnd > start + Math.floor(chunkSize * 0.55)) end = sentenceEnd + 1;
    }
    const chunk = cleaned.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= cleaned.length) break;
    start = Math.max(0, end - overlap);
  }

  return chunks;
}
