// geminiService.js
// Does OCR (handwriting recognition) + flashcard synthesis in one Gemini call.
//
// Env var required: GEMINI_API_KEY=your_key_here (already in your .env)

const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// "gemini-flash-latest" always points to Google's current stable Flash model —
// safer than hardcoding a dated model ID, since Google deprecates versions often.
const model = genAI.getGenerativeModel({
  model: "gemini-3.5-flash-lite",
  generationConfig: {
    maxOutputTokens: 8192,
  },
});

function bufferToGenerativePart(buffer, mimeType) {
  return {
    inlineData: {
      data: buffer.toString("base64"),
      mimeType,
    },
  };
}

function buildPrompt(userLevel, targetCardCount = 6) {
  const level = (userLevel || "Medium").toLowerCase();
  const depthGuidance = {
    easy: "direct recall questions (definitions, simple facts, one-line answers)",
    medium: "application-based questions that require explaining a concept in context, not just repeating a definition",
    difficult: "synthesis and reasoning questions — comparisons, cause-effect, 'why' or 'what would happen if' style questions that require connecting multiple ideas from the notes",
  }[level] || "application-based questions";

  return `You are an OCR and study-assistant system. You will be given an image of handwritten or printed study notes (single subject, may include print or cursive handwriting).

Do the following, in order:
1. Extract ALL text from the image as accurately as possible. Preserve the original meaning even if some words are ambiguous — use context to resolve unclear handwriting.
2. From the extracted text, generate about ${targetCardCount} flashcards, covering ALL parts of the notes evenly from start to end, not just the beginning. Avoid duplicate or near-duplicate questions. Each flashcard must be a { "question": "...", "answer": "..." } pair.
3. The flashcards should be at a "${level}" difficulty level, meaning: ${depthGuidance}.
4. Do NOT just copy sentences as question/answer pairs — synthesize concepts. A flashcard should test understanding, not just quote the notes.

Respond ONLY with valid JSON in exactly this shape, no markdown fences, no preamble:
{
  "extractedText": "string containing all extracted text",
  "confidence": "high" | "medium" | "low",
  "flashcards": [
    { "question": "string", "answer": "string" }
  ]
}

"confidence" reflects how legible/certain you are about the handwriting overall — set it to "low" if large portions were ambiguous or guessed.`;
}

async function extractTextFromImage(imageBuffer, mimeType) {
  const imagePart = bufferToGenerativePart(imageBuffer, mimeType);
  const prompt = `You are an OCR system. Extract ALL text from this image or PDF of handwritten or printed study notes as accurately as possible. If the document has multiple pages, read all pages and return the text in page order. Preserve the original meaning even if some words are ambiguous — use context to resolve unclear handwriting.

Respond ONLY with valid JSON in exactly this shape, no markdown fences, no preamble:
{
  "extractedText": "string containing all extracted text",
  "confidence": "high" | "medium" | "low"
}`;

  let attempts = 0;
  while (attempts < 5) {
    try {
      const result = await model.generateContent([prompt, imagePart]);
      const responseText = result.response.text();
      const cleaned = responseText.replace(/```json\s*|\s*```/g, "").trim();

      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (err) {
        throw new Error(
          `Gemini returned non-JSON response, could not parse. Raw response: ${responseText.slice(0, 300)}`
        );
      }

      if (typeof parsed.extractedText !== "string") {
        throw new Error("Gemini response missing extractedText field.");
      }

      return parsed;
    } catch (err) {
      attempts++;
      const isRateLimitOrUnavailable = err.status === 429 || err.status === 503 || (err.message && (err.message.includes("429") || err.message.includes("503") || err.message.includes("quota")));
      if (isRateLimitOrUnavailable && attempts < 5) {
        console.log(`[Gemini OCR] Rate limit / 503 encountered. Waiting 12s before retry ${attempts}/5...`);
        await new Promise((resolve) => setTimeout(resolve, 12000));
      } else {
        throw err;
      }
    }
  }
}

async function generateFlashcardsFromText(extractedText, userLevel = "Medium") {
  const words = (extractedText || "").trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const targetCardCount = Math.min(40, Math.max(5, Math.round(wordCount / 70)));

  const prompt = buildPrompt(userLevel, targetCardCount).replace(
    "You will be given an image of handwritten or printed study notes (single subject, may include print or cursive handwriting).",
    `You will be given already-extracted text from study notes:\n\n"""${extractedText}"""`
  );

  let lastError;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const result = await model.generateContent([prompt]);
      const responseText = result.response.text();
      const cleaned = responseText.replace(/```json\s*|\s*```/g, "").trim();

      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (err) {
        const firstBrace = cleaned.indexOf("{");
        const lastBrace = cleaned.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
          try {
            parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
          } catch (_) {}
        }

        if (!parsed) {
          throw new Error(
            `Gemini returned non-JSON response, could not parse. Raw response: ${responseText.slice(0, 300)}`
          );
        }
      }

      const flashcards = parsed && Array.isArray(parsed.flashcards)
        ? parsed.flashcards
        : Array.isArray(parsed)
        ? parsed
        : null;

      if (!flashcards) {
        throw new Error("Gemini response missing flashcards field.");
      }

      return flashcards;
    } catch (err) {
      lastError = err;
      const isJsonParseOrStructureError =
        err.message &&
        (err.message.includes("could not parse") ||
          err.message.includes("missing flashcards field"));

      if (attempt === 1 && isJsonParseOrStructureError) {
        console.warn(`[Gemini Flashcards] Attempt 1 failed (${err.message}). Retrying once...`);
        continue;
      }
      throw lastError;
    }
  }
}

module.exports = { extractTextFromImage, generateFlashcardsFromText, buildPrompt };