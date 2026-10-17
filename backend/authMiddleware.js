const admin = require("firebase-admin");

/**
 * Middleware to verify Firebase ID Token in Authorization header.
 * Expects header format: Authorization: Bearer <idToken>
 * Attaches req.user (decoded token) and req.userId (uid) to request object.
 */
const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: Missing or invalid Authorization token header" });
  }

  const idToken = authHeader.split("Bearer ")[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    req.user = decodedToken;
    req.userId = decodedToken.uid;
    next();
  } catch (error) {
    console.error("Firebase ID Token verification error:", error.message);
    return res.status(401).json({ error: "Unauthorized: Invalid or expired Firebase ID token" });
  }
};

module.exports = verifyFirebaseToken;
