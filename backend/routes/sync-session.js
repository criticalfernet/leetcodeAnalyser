import express from "express";
const router = express.Router();

router.post("/sync-session", (req, res) => {
  const { session } = req.body;

  if (!session || typeof session !== "string") {
    return res.status(400).json({ error: "Invalid session" });
  }

  process.env.LEETCODE_SESSION = session;

  return res.json({ success: true });
});

export default router;