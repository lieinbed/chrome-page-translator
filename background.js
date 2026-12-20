const MAX_QUERY_LENGTH = 1800;
const MAX_CONCURRENT_REQUESTS = 3;

function splitText(text) {
  const chunks = [];
  let remaining = text;

  while (remaining.length > MAX_QUERY_LENGTH) {
    let splitAt = remaining.lastIndexOf(" ", MAX_QUERY_LENGTH);
    if (splitAt < MAX_QUERY_LENGTH * 0.6) {
      splitAt = MAX_QUERY_LENGTH;
    }
    if (splitAt > 0 && splitAt < remaining.length) {
      const previousCodeUnit = remaining.charCodeAt(splitAt - 1);
      if (previousCodeUnit >= 0xd800 && previousCodeUnit <= 0xdbff) {
        splitAt -= 1;
      }
    }
    chunks.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt);
  }

  if (remaining) {
    chunks.push(remaining);
  }
  return chunks;
}

async function translateChunk(text, targetLanguage) {
  const requestUrl = new URL("https://translate.googleapis.com/translate_a/single");
  requestUrl.searchParams.set("client", "gtx");
  requestUrl.searchParams.set("sl", "auto");
  requestUrl.searchParams.set("tl", targetLanguage);
  requestUrl.searchParams.set("dt", "t");
  requestUrl.searchParams.set("q", text);

  const response = await fetch(requestUrl);
  if (!response.ok) {
    throw new Error("Translation service returned " + response.status);
  }

  const payload = await response.json();
  const translatedText = Array.isArray(payload?.[0])
    ? payload[0].map((segment) => segment?.[0] || "").join("")
    : "";
  if (!translatedText && text.trim()) {
    throw new Error("Translation service returned an empty result");
  }
  return translatedText;
}

async function translateText(text, targetLanguage) {
  try {
    const chunks = splitText(text);
    const translations = [];
    for (const chunk of chunks) {
      translations.push(await translateChunk(chunk, targetLanguage));
    }
    return { ok: true, text: translations.join("") };
  } catch {
    return { ok: false };
  }
}

async function translateTexts(texts, targetLanguage) {
  const results = new Array(texts.length);
  let nextIndex = 0;
  const workerCount = Math.min(MAX_CONCURRENT_REQUESTS, texts.length);

  async function runWorker() {
    while (nextIndex < texts.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await translateText(texts[index], targetLanguage);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "TRANSLATE_TEXTS") {
    return false;
  }

  if (!Array.isArray(message.texts) || typeof message.targetLanguage !== "string") {
    sendResponse({ error: "Invalid translation request." });
    return false;
  }

  translateTexts(message.texts, message.targetLanguage)
    .then((results) => sendResponse({ results }))
    .catch(() => sendResponse({ error: "Translation service is unavailable." }));
  return true;
});
