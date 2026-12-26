import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 10000;
const MODEL = "llama-3.3-70b-versatile";

app.use(express.json());
app.use(express.static("public"));

async function callGroq(prompt) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is missing in environment variables.");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.7
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Groq API error (${response.status}): ${JSON.stringify(data)}`);
  }

  const text = data?.choices?.[0]?.message?.content?.trim() || "";

  if (!text) {
    throw new Error("Empty response received from Groq API.");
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

    const text = await callGroq(prompt);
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

    const text = await callGroq(prompt);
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

    const text = await callGroq(prompt);
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`clipcraft.ai server running on http://localhost:${PORT}`);
});
