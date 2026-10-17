// notesRoute.js
// Two-step flow:
// 1. POST /notes/extract  — upload image, get back extracted text (no flashcards yet)
// 2. POST /notes/generate — send confirmed text + userLevel + title, get flashcards + save note

const express = require("express");
const multer = require("multer");
const { extractTextFromImage, generateFlashcardsFromText } = require("./geminiService");
const db = require("./firestore");
const verifyFirebaseToken = require("./authMiddleware");

const router = express.Router();

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      const error = new Error("Only JPG, PNG, or PDF files are supported.");
      error.code = "INVALID_FILE_TYPE";
      cb(error, false);
    }
  },
});

// Middleware to handle multer upload and return clean 400 errors for file size and invalid types
const handleUpload = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "File size exceeds the 10MB limit." });
      }
      if (err.code === "INVALID_FILE_TYPE" || err.message === "Only JPG, PNG, or PDF files are supported.") {
        return res.status(400).json({ error: "Only JPG, PNG, or PDF files are supported." });
      }
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(400).json({ error: err.message || "Failed to process uploaded file." });
    }
    next();
  });
};

// STEP 1: extract text only (Secured with verifyFirebaseToken)
router.post("/extract", verifyFirebaseToken, handleUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded. Field name must be 'image'." });
    }

    const { extractedText, confidence } = await extractTextFromImage(
      req.file.buffer,
      req.file.mimetype
    );

    return res.status(200).json({ extractedText, confidence });
  } catch (err) {
    console.error("Error extracting text:", err);
    const status = err.status === 503 || err.statusCode === 503 ? 503 : 500;
    const message =
      status === 503
        ? "The AI service is busy, please try again in a moment"
        : err.message || "Failed to extract text from notes.";
    return res.status(status).json({ error: message, detail: err.message });
  }
});

// STEP 2: generate flashcards from confirmed text, then save with userId
router.post("/generate", verifyFirebaseToken, express.json(), async (req, res) => {
  try {
    const { extractedText, userLevel, title } = req.body;

    if (!extractedText) {
      return res.status(400).json({ error: "extractedText is required." });
    }

    const flashcards = await generateFlashcardsFromText(extractedText, userLevel || "Medium");

    const noteRef = await db.collection("notes").add({
      userId: req.userId,
      title: title || "Untitled",
      rawText: extractedText,
      userLevel: userLevel || "Medium",
      createdAt: new Date().toISOString(),
      cardCount: flashcards.length,
    });

    const batch = db.batch();
    const flashcardRefs = [];
    flashcards.forEach((card) => {
      const ref = db.collection("flashcards").doc();
      flashcardRefs.push({ id: ref.id, ...card });
      batch.set(ref, {
        noteId: noteRef.id,
        question: card.question,
        answer: card.answer,
        createdAt: new Date().toISOString(),
      });
    });
    await batch.commit();

    return res.status(201).json({
      id: noteRef.id,
      title,
      rawText: extractedText,
      userLevel,
      cardCount: flashcards.length,
      flashcards: flashcardRefs,
    });
  } catch (err) {
    console.error("Error generating flashcards:", err);
    const status = err.status === 503 || err.statusCode === 503 ? 503 : 500;
    const message =
      status === 503
        ? "The AI service is busy, please try again in a moment"
        : err.message || "Failed to generate flashcards.";
    return res.status(status).json({ error: message, detail: err.message });
  }
});

module.exports = router;