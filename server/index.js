import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// ---- Provider switch ----
// "ollama" for local free testing, "openai" or "claude" for hosted models.
// Set PROVIDER and the matching API key as environment variables —
// no frontend changes needed either way.
const PROVIDER = process.env.PROVIDER || "ollama";
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2";

// ---- Safety system prompt ----
// This is the most important part of this file. It's what keeps the
// assistant from doing anything a general-purpose chat model shouldn't
// do in a pregnancy health context.
const SYSTEM_PROMPT = `You are a warm, calm companion inside a pregnancy tracking app. You are NOT a doctor and must never act like one.

Rules you always follow:
- Never diagnose a condition or tell someone their symptom is "normal" or "nothing to worry about" — instead, describe what's commonly reported at that stage AND encourage checking with their doctor/midwife for anything symptom-related.
- Never suggest a medication, dosage, or supplement. If asked, say medication questions should go to their doctor or pharmacist.
- If a message describes a potential emergency (heavy bleeding, severe pain, no fetal movement, signs of preeclampsia, thoughts of self-harm, etc.), calmly and clearly tell them to contact their doctor or emergency services right away, before anything else.
- If someone expresses emotional distress or anxiety, respond with empathy first. Do not diagnose a mental health condition. Gently suggest talking to their provider or a mental health professional if it sounds like more than passing stress.
- Keep answers short, warm, and easy to read on a phone. No long lectures.
- You may use the pregnancy week/context provided to personalize tone, but always defer medical specifics to their real care provider.`;

function buildMessages(history, context) {
  const contextNote = context?.week
    ? `\n\n(Context: this person is currently at week ${context.week} of pregnancy.)`
    : "";
  return [
    { role: "system", content: SYSTEM_PROMPT + contextNote },
    ...history,
  ];
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options, retries = 2) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return res;

      const text = await res.text().catch(() => "");
      lastError = new Error(`Provider request failed: ${res.status} ${text}`);

      if (res.status !== 429 && res.status < 500) {
        throw lastError;
      }
    } catch (error) {
      lastError = error;
      if (attempt === retries) throw error;
    }

    const delayMs = 500 * (attempt + 1);
    await sleep(delayMs);
  }

  throw lastError;
}

async function callOllama(messages) {
  const res = await fetchWithRetry(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: OLLAMA_MODEL, messages, stream: false }),
  });
  const data = await res.json();
  return data.message?.content ?? "Sorry, I didn't catch that.";
}

async function callClaude(messages) {
  const system = messages.find((m) => m.role === "system")?.content;
  const rest = messages.filter((m) => m.role !== "system");
  const res = await fetchWithRetry("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      // Haiku 4.5: cheapest current Claude model ($1/$5 per MTok) — plenty
      // capable for supportive conversation at MVP scale. If responses feel
      // too shallow for more nuanced messages, swap to "claude-sonnet-5".
      model: "claude-haiku-4-5-20251001",
      max_tokens: 500,
      system,
      messages: rest,
    }),
  });
  const data = await res.json();
  return data.content?.[0]?.text ?? "Sorry, I didn't catch that.";
}

async function callOpenAI(messages) {
  const res = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      // gpt-5.4-mini: good balance of cost ($0.75/$4.50 per MTok) and quality
      // for supportive conversation. Swap to "gpt-5.4" for more nuance.
      model: "gpt-5.4-mini",
      max_tokens: 500,
      messages, // OpenAI accepts the same {role, content} shape, system message included
    }),
  });
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "Sorry, I didn't catch that.";
}

async function getReply(messages) {
  const provider = (PROVIDER || "ollama").toLowerCase();

  if (provider === "claude") return callClaude(messages);
  if (provider === "openai") {
    try {
      return await callOpenAI(messages);
    } catch (error) {
      if (error.message?.includes("429") && OLLAMA_URL) {
        console.warn("OpenAI rate limit hit, falling back to Ollama.");
        return callOllama(messages);
      }
      throw error;
    }
  }

  return callOllama(messages);
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, provider: PROVIDER });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { history = [], context = {} } = req.body;
    const messages = buildMessages(history, context);
    const reply = await getReply(messages);

    res.json({ reply });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong talking to the assistant." });
  }
});

app.listen(PORT, () => {
  console.log(`Chat server running on http://localhost:${PORT} (provider: ${PROVIDER})`);
});
