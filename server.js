import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 10000;
const MODEL = "gemini-2.0-flash";

app.use(express.json());
app.use(express.static("public"));

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in environment variables.");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }]
        }
      ]
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Gemini API error (${response.status}): ${JSON.stringify(data)}`);
  }

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim() || "";

  if (!text) {
    throw new Error("Empty response received from Gemini API.");
  }

  return text;
}

app.post("/api/generate/script", async (req, res) => {
  try {
    const { topic, lang = "Hinglish (Hindi + English)", tone = "Viral / Catchy" } = req.body || {};
    if (!topic || !topic.trim()) {
      return res.status(400).json({ error: "Topic is required." });
    }

    const prompt = `Create 3 catchy viral hooks and a short, engaging reel/short video script on the topic: "${topic.trim()}".
Language: ${lang}
Tone: ${tone}
Keep it punchy, practical, and easy to record.`;

    const text = await callGemini(prompt);
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/generate/caption", async (req, res) => {
  try {
    const { topic, lang = "Hinglish (Hindi + English)", tone = "Viral / Catchy" } = req.body || {};
    if (!topic || !topic.trim()) {
      return res.status(400).json({ error: "Topic is required." });
    }

    const prompt = `Write 3 social media captions with relevant hashtags for a short video on: "${topic.trim()}".
Language: ${lang}
Tone: ${tone}`;

    const text = await callGemini(prompt);
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/generate/ideas", async (req, res) => {
  try {
    const { topic, lang = "Hinglish (Hindi + English)", tone = "Viral / Catchy" } = req.body || {};
    if (!topic || !topic.trim()) {
      return res.status(400).json({ error: "Topic is required." });
    }

    const prompt = `Give 5 creative short-form video ideas around: "${topic.trim()}".
Language: ${lang}
Tone: ${tone}`;

    const text = await callGemini(prompt);
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`clipcraft.ai server running on http://localhost:${PORT}`);
});
