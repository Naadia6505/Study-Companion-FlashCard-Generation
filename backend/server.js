require("dotenv").config();

const express = require("express");
const cors = require("cors");
const db = require("./firestore");
const notesRoute = require("./notesRoute");
const verifyFirebaseToken = require("./authMiddleware");
const { askAboutNotes } = require("./geminiService");

const app = express();
app.use(cors());
app.use(express.json());

// Mount OCR & AI extraction/generation routes at /notes
app.use("/notes", notesRoute);

// ---------- SECURED NOTES ENDPOINTS ----------

// CREATE a note
app.post("/notes", verifyFirebaseToken, async (req, res) => {
  try {
    const { title, rawText, userLevel } = req.body;
    const noteRef = await db.collection("notes").add({
      userId: req.userId,
      title: title || "Untitled",
      rawText: rawText || "",
      userLevel: userLevel || "Student",
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ id: noteRef.id });
  } catch (err) {
    console.error("Error creating note:", err);
    res.status(500).json({ error: "Failed to create note" });
  }
});

// LIST all notes for the authenticated user
app.get("/notes", verifyFirebaseToken, async (req, res) => {
  try {
    const snapshot = await db
      .collection("notes")
      .where("userId", "==", req.userId)
      .get();
    
    const notes = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    if (notes.length > 0) {
      const noteIds = notes.map((note) => note.id);
      const cardCountMap = {};
      noteIds.forEach((id) => {
        cardCountMap[id] = 0;
      });

      // Query flashcards in chunks of 30 (Firestore 'in' limit)
      const chunkSize = 30;
      for (let i = 0; i < noteIds.length; i += chunkSize) {
        const chunk = noteIds.slice(i, i + chunkSize);
        const flashcardsSnap = await db
          .collection("flashcards")
          .where("noteId", "in", chunk)
          .get();

        flashcardsSnap.docs.forEach((fDoc) => {
          const noteId = fDoc.data().noteId;
          if (noteId && cardCountMap[noteId] !== undefined) {
            cardCountMap[noteId] += 1;
          }
        });
      }

      notes.forEach((note) => {
        note.cardCount = cardCountMap[note.id] ?? (note.cardCount || 0);
      });
    }

    // Sort array in memory by createdAt descending
    notes.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    res.json(notes);
  } catch (err) {
    console.error("Error fetching notes:", err);
    res.status(500).json({ error: "Failed to fetch notes" });
  }
});

// GET one note + its flashcards for the authenticated user
app.get("/notes/:id", verifyFirebaseToken, async (req, res) => {
  try {
    const noteDoc = await db.collection("notes").doc(req.params.id).get();
    if (!noteDoc.exists) return res.status(404).json({ error: "Note not found" });

    const noteData = noteDoc.data();
    if (noteData.userId && noteData.userId !== req.userId) {
      return res.status(403).json({ error: "Forbidden: Access denied to this note" });
    }

    const flashcardsSnap = await db
      .collection("flashcards")
      .where("noteId", "==", req.params.id)
      .get();
    const flashcards = flashcardsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    res.json({ id: noteDoc.id, ...noteData, flashcards });
  } catch (err) {
    console.error("Error fetching note details:", err);
    res.status(500).json({ error: "Failed to fetch note" });
  }
});

// DELETE a note (and its flashcards) if owned by user
app.delete("/notes/:id", verifyFirebaseToken, async (req, res) => {
  try {
    const noteDoc = await db.collection("notes").doc(req.params.id).get();
    if (!noteDoc.exists) return res.status(404).json({ error: "Note not found" });

    const noteData = noteDoc.data();
    if (noteData.userId && noteData.userId !== req.userId) {
      return res.status(403).json({ error: "Forbidden: Cannot delete this note" });
    }

    await db.collection("notes").doc(req.params.id).delete();

    const flashcardsSnap = await db
      .collection("flashcards")
      .where("noteId", "==", req.params.id)
      .get();
    const batch = db.batch();
    flashcardsSnap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();

    res.json({ success: true });
  } catch (err) {
    console.error("Error deleting note:", err);
    res.status(500).json({ error: "Failed to delete note" });
  }
});

// ---------- FLASHCARDS ----------

// ADD a flashcard to a note
app.post("/notes/:id/flashcards", verifyFirebaseToken, async (req, res) => {
  try {
    const noteDoc = await db.collection("notes").doc(req.params.id).get();
    if (!noteDoc.exists) return res.status(404).json({ error: "Note not found" });
    if (noteDoc.data().userId && noteDoc.data().userId !== req.userId) {
      return res.status(403).json({ error: "Forbidden: Cannot add flashcard to this note" });
    }

    const { question, answer } = req.body;
    const cardRef = await db.collection("flashcards").add({
      noteId: req.params.id,
      question: question || "",
      answer: answer || "",
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ id: cardRef.id });
  } catch (err) {
    console.error("Error adding flashcard:", err);
    res.status(500).json({ error: "Failed to add flashcard" });
  }
});

// ---------- ASK YOUR NOTES ----------

// Simple in-memory rate limiter: ~20 requests per minute per user
const askRateLimitMap = new Map(); // userId -> array of timestamps

const askRateLimiter = (req, res, next) => {
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized: Missing user authentication" });
  }

  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxRequests = 20;

  const timestamps = askRateLimitMap.get(userId) || [];
  const recentTimestamps = timestamps.filter((time) => now - time < windowMs);

  if (recentTimestamps.length >= maxRequests) {
    return res.status(429).json({
      error: "Rate limit exceeded. You can make up to 20 requests per minute. Please try again shortly.",
    });
  }

  recentTimestamps.push(now);
  askRateLimitMap.set(userId, recentTimestamps);

  // Periodic cleanup if map grows large
  if (askRateLimitMap.size > 2000) {
    for (const [uid, times] of askRateLimitMap.entries()) {
      const activeTimes = times.filter((t) => now - t < windowMs);
      if (activeTimes.length === 0) {
        askRateLimitMap.delete(uid);
      } else {
        askRateLimitMap.set(uid, activeTimes);
      }
    }
  }

  next();
};

// ASK a question about a note's raw text using Gemini
app.post("/notes/:id/ask", verifyFirebaseToken, askRateLimiter, async (req, res) => {
  try {
    const { question, history } = req.body;

    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({ error: "A valid question is required." });
    }

    // Cap question at ~500 characters
    const cleanQuestion = question.trim().slice(0, 500);

    // Cap history at the last 6 messages
    const cleanHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((item) => item && typeof item === "object" && typeof item.text === "string")
          .map((item) => ({
            role: item.role === "model" || item.role === "assistant" ? "model" : "user",
            text: String(item.text).slice(0, 500),
          }))
      : [];

    const noteDoc = await db.collection("notes").doc(req.params.id).get();
    if (!noteDoc.exists) {
      return res.status(404).json({ error: "Note not found" });
    }

    const noteData = noteDoc.data();
    if (noteData.userId !== req.userId) {
      return res.status(403).json({ error: "Forbidden: Access denied to this note" });
    }

    const answer = await askAboutNotes(noteData.rawText || "", cleanQuestion, cleanHistory);
    return res.json({ answer });
  } catch (err) {
    console.error("Error answering question about note:", err);
    return res.status(500).json({ error: "Failed to answer question from your notes.", detail: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));