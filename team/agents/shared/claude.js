const {
  LLM_PROVIDERS,
  CLAUDE_API_KEY,
  CLAUDE_MODEL,
  CLAUDE_MODEL_FAST,
  GEMINI_API_KEY,
  GEMINI_TEXT_MODEL,
  GEMINI_TEXT_MODEL_FAST,
  OPENAI_API_KEY,
  OPENAI_TEXT_MODEL,
  OPENAI_TEXT_MODEL_FAST,
  CLOUD_ROUTINE,
  BLOG_CODEX_REVIEW, BLOG_REVIEW_MODEL, BLOG_REVIEW_FAST_MODEL,
} = require("./config");

// Every agent reaches the model through this file, so the provider switch lives here.
// LLM_PROVIDERS=openai,gemini (see config.js) tries each provider in order and falls back
// to the next when one fails; "main" is the writing model, "fast" the helpers.

const RETRY_DELAY = 10000;
const MAX_RETRIES = 3;

const KEYS = { claude: CLAUDE_API_KEY, gemini: GEMINI_API_KEY, openai: OPENAI_API_KEY };
const KEY_NAMES = { claude: "CLAUDE_API_KEY", gemini: "GEMINI_API_KEY", openai: "OPENAI_API_KEY" };

let anthropicClient = null;
let geminiClient = null;

function readyProviders() {
  return LLM_PROVIDERS.filter((p) => KEYS[p] && providers[p]);
}

function hasLLMKey() {
  return readyProviders().length > 0;
}

function requireKey() {
  if (hasLLMKey()) return;
  const names = LLM_PROVIDERS.map((p) => KEY_NAMES[p] || `${p} (unknown provider)`).join(" or ");
  throw new Error(`${names} is not set (LLM_PROVIDERS=${LLM_PROVIDERS.join(",")}) — add it to team/.env`);
}

/** One line per configured text provider: set or missing, never the key itself. */
function providerSummary() {
  return LLM_PROVIDERS.map((p) => `${p}: ${KEYS[p] ? "key set" : "key missing, skipped"}`).join("; ");
}

async function callClaude(tier, systemPrompt, userMessage, maxTokens, options = {}) {
  if (!anthropicClient) {
    const Anthropic = require("@anthropic-ai/sdk");
    anthropicClient = new Anthropic({ apiKey: CLAUDE_API_KEY });
  }
  const response = await anthropicClient.messages.create({
    model: tier === "fast" ? CLAUDE_MODEL_FAST : CLAUDE_MODEL,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
    ...(options.schema ? { output_config: { format: { type: 'json_schema', schema: options.schema } } } : {}),
  });
  const text = response.content.find((b) => b.type === "text")?.text || "";
  return { text, truncated: response.stop_reason === "max_tokens", ...(options.schema ? { stopReason: response.stop_reason } : {}) };
}

async function callGemini(tier, systemPrompt, userMessage, maxTokens) {
  if (!geminiClient) {
    const { GoogleGenAI } = require("@google/genai");
    geminiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  }
  const response = await geminiClient.models.generateContent({
    model: tier === "fast" ? GEMINI_TEXT_MODEL_FAST : GEMINI_TEXT_MODEL,
    contents: userMessage,
    config: {
      systemInstruction: systemPrompt,
      maxOutputTokens: withThinkingRoom(maxTokens),
    },
  });
  const finishReason = response.candidates?.[0]?.finishReason;
  const text = response.text || "";
  if (!text && finishReason && finishReason !== "STOP") {
    throw new Error(`Gemini returned no text (finishReason: ${finishReason})`);
  }
  return { text, truncated: finishReason === "MAX_TOKENS" };
}

// Reasoning models count their hidden thinking against the output limit, so a short
// answer can be cut off. Give them room well above the size of the answer itself.
function withThinkingRoom(maxTokens) {
  return Math.max(maxTokens * 4, 16384);
}

async function callOpenAI(tier, systemPrompt, userMessage, maxTokens, options = {}) {
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: BLOG_CODEX_REVIEW ? (tier === "fast" ? BLOG_REVIEW_FAST_MODEL : BLOG_REVIEW_MODEL) : (tier === "fast" ? OPENAI_TEXT_MODEL_FAST : OPENAI_TEXT_MODEL),
      instructions: systemPrompt,
      input: userMessage,
      max_output_tokens: withThinkingRoom(maxTokens),
      ...(options.schema ? { text: { format: { type: "json_schema", name: "icc_blog_review", strict: true, schema: options.schema } } } : {}),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`OpenAI ${res.status}: ${data.error?.message || res.statusText}`);
    err.status = res.status;
    throw err;
  }
  if (options.schema && (data.status !== 'completed' || (data.output || []).some(item => (item.content || []).some(part => part.type === 'refusal')))) {
    throw new Error('OpenAI review refused or incomplete');
  }
  const text = (data.output || [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content || [])
    .filter((part) => part.type === "output_text")
    .map((part) => part.text)
    .join("");
  const truncated = data.status === "incomplete" && data.incomplete_details?.reason === "max_output_tokens";
  if (!text && !truncated) throw new Error(`OpenAI returned no text (status: ${data.status || "unknown"})`);
  return { text, truncated, ...(options.schema ? { stopReason: 'end_turn' } : {}) };
}

// Tests replace entries here to stand in for the real APIs.
const providers = { claude: callClaude, gemini: callGemini, openai: callOpenAI };

function isRetryable(err) {
  const status = err.status || err.code;
  return (
    status === 429 ||
    status === 500 ||
    status === 503 ||
    status === 529 ||
    /overloaded|unavailable|rate limit/i.test(err.message || "")
  );
}

async function callWithRetries(call, tier, systemPrompt, userMessage, maxTokens, options) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await call(tier, systemPrompt, userMessage, maxTokens, options);
    } catch (err) {
      if (attempt === MAX_RETRIES || !isRetryable(err)) throw err;
      await new Promise((r) => setTimeout(r, RETRY_DELAY * attempt));
    }
  }
}

/**
 * One model call: each configured provider with a key in turn, retrying transient
 * errors, moving to the next provider when one fails (no credits, bad key, outage).
 * @returns {Promise<{text: string, truncated: boolean}>}
 */
async function callLLM(tier, systemPrompt, userMessage, maxTokens, options) {
  requireKey();
  const failures = [];
  for (const name of readyProviders()) {
    try {
      return await callWithRetries(providers[name], tier, systemPrompt, userMessage, maxTokens, options);
    } catch (err) {
      const reason = CLOUD_ROUTINE ? `provider request failed (status ${Number.isInteger(err.status) ? err.status : 'unavailable'})` : err.message;
      failures.push(`${name}: ${reason}`);
      console.warn(`[llm] ${name} failed (${reason})${failures.length < readyProviders().length ? ", trying the next provider" : ""}`);
    }
  }
  throw new Error(`Every text provider failed — ${failures.join(" | ")}`);
}

// A reply cut off at the token limit is an error for prose: publishing half an
// article is worse than failing the run. JSON callers must also reject incomplete responses.
async function callText(tier, systemPrompt, userMessage, maxTokens) {
  const { text, truncated } = await callLLM(tier, systemPrompt, userMessage, maxTokens);
  if (truncated) {
    throw new Error(`Model reply was cut off at the ${maxTokens}-token limit`);
  }
  return text;
}

// Validate the schema subset used by Blog reviewer contracts locally as well as on the wire.
function schemaMatches(value, schema) {
  if (schema.anyOf && !schema.anyOf.some(choice => schemaMatches(value, choice))) return false;
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (schema.type === 'null') return value === null;
  if (schema.type === 'string' && typeof value !== 'string') return false;
  if (schema.type === 'boolean' && typeof value !== 'boolean') return false;
  if (schema.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return false;
  if (schema.type === 'integer' && !Number.isInteger(value)) return false;
  if (schema.type === 'array') return Array.isArray(value) && (schema.minItems == null || value.length >= schema.minItems) && value.every(item => schemaMatches(item, schema.items || {}));
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    if ((schema.required || []).some(key => !Object.hasOwn(value, key))) return false;
    if (schema.additionalProperties === false && Object.keys(value).some(key => !Object.hasOwn(schema.properties || {}, key))) return false;
    return Object.entries(value).every(([key, item]) => !schema.properties?.[key] || schemaMatches(item, schema.properties[key]));
  }
  return true;
}

async function callJSON(tier, systemPrompt, userMessage, maxTokens, options) {
  const { text, truncated, stopReason } = await callLLM(tier, systemPrompt, userMessage, maxTokens, options);
  options?.onResponse?.({ text, truncated, stopReason });
  if (truncated) throw new Error(`Model JSON reply was cut off at the ${maxTokens}-token limit`);
  if (options?.schema && stopReason !== 'end_turn') throw new Error('Schema-bound JSON reply requires end_turn completion');
  const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  const parsed = JSON.parse(cleaned);
  if (BLOG_CODEX_REVIEW && options?.schema && !schemaMatches(parsed, options.schema)) throw new Error("Blog review does not match required schema");
  return parsed;
}

/**
 * Call the writing model with a system prompt and user message.
 * @returns {Promise<string>} The text response.
 */
async function claudeCall(systemPrompt, userMessage, maxTokens = 4096) {
  return callText("main", systemPrompt, userMessage, maxTokens);
}

/**
 * Call the writing model and parse the response as JSON.
 * Strips markdown fences if present; requires complete, valid JSON.
 */
async function claudeJSON(systemPrompt, userMessage, maxTokens = 4096, options) {
  return callJSON("main", systemPrompt, userMessage, maxTokens, options);
}

/**
 * Call the fast model for routine tasks.
 */
async function claudeCallFast(systemPrompt, userMessage, maxTokens = 4096) {
  return callText("fast", systemPrompt, userMessage, maxTokens);
}

/**
 * Call the fast model and parse the response as JSON.
 */
async function claudeJSONFast(systemPrompt, userMessage, maxTokens = 4096, options) {
  return callJSON("fast", systemPrompt, userMessage, maxTokens, options);
}

module.exports = { claudeCall, claudeJSON, claudeCallFast, claudeJSONFast, hasLLMKey, providerSummary, LLM_PROVIDER: LLM_PROVIDERS[0], _providers: providers };
