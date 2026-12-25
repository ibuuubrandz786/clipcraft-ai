// clipcraft.ai backend — proxies AI generation requests to the Anthropic API.
// Keeps the API key server-side only; the browser never sees it.

require('dotenv').config();
const express = require('express');
const path = require('path');

const API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5';
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

if (!API_KEY) {
  console.warn(
    '[clipcraft.ai] WARNING: ANTHROPIC_API_KEY is not set. ' +
    'Copy .env.example to .env and add your key, or requests will fail with 500.'
  );
}

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---- Helper: call Claude and return plain text ----
async function callClaude({ system, user, maxTokens = 700 }) {
  if (!API_KEY) {
    const err = new Error('Server is missing ANTHROPIC_API_KEY.');
    err.status = 500;
    throw err;
  }

  const res = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`Anthropic API error (${res.status}): ${detail.slice(0, 300)}`);
    err.status = res.status === 429 ? 429 : 502;
    throw err;
  }

  const data = await res.json();
  const text = (data.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!text) {
    const err = new Error('Model returned no text content.');
    err.status = 502;
    throw err;
  }
  return text;
}

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

function handleError(res, err) {
  console.error('[clipcraft.ai]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Unexpected server error.' });
}

// ---- Script & Hook generator ----
app.post('/api/generate/script', async (req, res) => {
  const { topic, lang, tone } = req.body || {};
  if (!topic || !topic.trim()) return badRequest(res, 'Please provide a video topic.');

  const system =
    'You are an expert short-form video scriptwriter for Instagram Reels / YouTube Shorts ' +
    'aimed at an Indian creator audience. You write punchy, scroll-stopping hooks and tight, ' +
    'timestamped scripts. Always respond in the exact language/register requested, and only ' +
    'output the requested content — no preamble, no meta-commentary.';

  const user =
    `Topic: "${topic.trim()}"\n` +
    `Language: ${lang || 'Hinglish'}\n` +
    `Tone: ${tone || 'Viral / Catchy'}\n\n` +
    'Produce:\n' +
    '1. Three alternative viral opening hooks (1 line each, numbered).\n' +
    '2. A 30-second reel script broken into [0-3s Hook], [4-22s Value] (2-3 concrete, specific points — no filler), and [23-30s Call To Action].\n' +
    'Keep it tight, specific to the topic (not generic), and natural to read aloud.';

  try {
    const text = await callClaude({ system, user, maxTokens: 700 });
    res.json({ text });
  } catch (err) {
    handleError(res, err);
  }
});

// ---- Caption & hashtags generator ----
app.post('/api/generate/caption', async (req, res) => {
  const { topic, lang } = req.body || {};
  if (!topic || !topic.trim()) return badRequest(res, 'Please provide a video topic.');

  const system =
    'You write ready-to-post social captions for Reels/Shorts for an Indian creator audience. ' +
    'Respond only with the caption and hashtags, nothing else.';

  const user =
    `Topic: "${topic.trim()}"\n` +
    `Language: ${lang || 'Hinglish'}\n\n` +
    'Write a short, engaging caption (2-4 lines) that fits the topic specifically, ending with ' +
    'a soft call-to-action (save/share/comment), followed by a line of 8-10 relevant hashtags ' +
    '(mix of broad and niche, no generic spam-only tags).';

  try {
    const text = await callClaude({ system, user, maxTokens: 350 });
    res.json({ text });
  } catch (err) {
    handleError(res, err);
  }
});

// ---- Viral idea generator ----
app.post('/api/generate/ideas', async (req, res) => {
  const { niche } = req.body || {};
  if (!niche || !niche.trim()) return badRequest(res, 'Please provide a niche.');

  const system =
    'You are a short-form content strategist for the Indian creator market. ' +
    'Respond ONLY with a JSON array of exactly 5 strings — no markdown, no numbering, no commentary. ' +
    'Each string is one specific, non-generic Reel/Short idea title (Hinglish is fine where natural).';

  const user = `Niche: "${niche.trim()}"\nGive 5 fresh, specific, currently-relevant video ideas for this niche.`;

  try {
    const raw = await callClaude({ system, user, maxTokens: 400 });
    let ideas;
    try {
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      ideas = JSON.parse(jsonMatch ? jsonMatch[0] : raw);
    } catch {
      // Fallback: split into lines if the model didn't return clean JSON
      ideas = raw
        .split('\n')
        .map((l) => l.replace(/^[\s\-\d.\)]+/, '').trim())
        .filter(Boolean)
        .slice(0, 5);
    }
    if (!Array.isArray(ideas) || ideas.length === 0) {
      throw new Error('Could not parse idea list from model output.');
    }
    res.json({ ideas });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, hasKey: Boolean(API_KEY), model: MODEL });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`clipcraft.ai server running on http://localhost:${PORT}`);
});
