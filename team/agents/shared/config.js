const path = require("path");
require("dotenv").config({ path: process.env.ICC_ENV_FILE || path.resolve(__dirname, "../../.env"), quiet: true, override: true });

const TEAM_ROOT = path.resolve(__dirname, "../..");
const SITE_ROOT = path.resolve(TEAM_ROOT, "..");
const MEMORY_DIR = path.join(TEAM_ROOT, "memory");
const REPORTS_DIR = path.join(TEAM_ROOT, "reports");

// Blog posts are Markdown files in the site repo; the env overrides exist for tests.
const CONTENT_DIR = process.env.BLOG_CONTENT_DIR || path.join(SITE_ROOT, "content", "blog");
const BLOG_IMAGE_DIR = process.env.BLOG_IMAGE_DIR || path.join(SITE_ROOT, "public", "images", "blog");

const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY || "";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const CLOUD_ROUTINE = process.env.ICC_CLOUD_ROUTINE === '1';
// Opt-in is meaningful only inside the Blog CLI or the Blog wrapper's status check.
const BLOG_CODEX_REVIEW = CLOUD_ROUTINE && process.env.ICC_BLOG_CODEX_REVIEW === '1' &&
  ((path.basename(process.argv[1] || '') === 'pm.js' && process.argv[2] === 'blog') ||
   (path.basename(process.argv[1] || '') === 'provider-status.js' && process.env.ICC_ROUTINE_KIND === 'blog'));
const BLOG_REVIEW_MODEL = process.env.ICC_BLOG_REVIEW_MODEL || 'gpt-6-luna';
const BLOG_REVIEW_FAST_MODEL = process.env.ICC_BLOG_REVIEW_FAST_MODEL || 'gpt-6-luna';
const BLOG_AUTHOR_MODEL = process.env.ICC_BLOG_AUTHOR_MODEL || 'gpt-6.1-terra';
if (BLOG_CODEX_REVIEW && (!BLOG_REVIEW_MODEL.trim() || !BLOG_REVIEW_FAST_MODEL.trim() ||
    [BLOG_REVIEW_MODEL, BLOG_REVIEW_FAST_MODEL].some(m => m.trim().toLowerCase() === BLOG_AUTHOR_MODEL.trim().toLowerCase()))) {
  throw new Error('Blog reviewer models must be distinct from the session author model');
}

// Which APIs answer the text calls, tried in order: LLM_PROVIDERS=openai,gemini falls back
// to Gemini when OpenAI fails. The older single LLM_PROVIDER still works; with neither set,
// use whichever key is present.
const LLM_PROVIDERS = (
  CLOUD_ROUTINE ? (BLOG_CODEX_REVIEW ? 'openai' : 'claude') : process.env.LLM_PROVIDERS || process.env.LLM_PROVIDER || (CLAUDE_API_KEY ? "claude" : GEMINI_API_KEY ? "gemini" : "claude")
).split(",").map((p) => p.trim().toLowerCase()).filter(Boolean);
const LLM_PROVIDER = LLM_PROVIDERS[0];

module.exports = {
  TEAM_ROOT,
  SITE_ROOT,
  MEMORY_DIR,
  REPORTS_DIR,
  CONTENT_DIR,
  BLOG_IMAGE_DIR,
  KEYWORD_QUEUE_PATH: path.join(MEMORY_DIR, "keyword-queue.json"),
  LINK_BANK_PATH: path.join(TEAM_ROOT, "data", "external-link-bank.json"),

  BLOG_AUTHOR: process.env.BLOG_AUTHOR || "ISO Certification Consultants Editorial Team",
  BLOG_TIMEZONE: "America/Toronto",

  LLM_PROVIDER,
  CLOUD_ROUTINE,
  BLOG_CODEX_REVIEW,
  BLOG_REVIEW_MODEL,
  BLOG_REVIEW_FAST_MODEL,
  LLM_PROVIDERS,
  CLAUDE_API_KEY,
  CLAUDE_MODEL: "claude-sonnet-4-6",
  CLAUDE_MODEL_FAST: "claude-haiku-4-5-20251001",
  GEMINI_TEXT_MODEL: process.env.GEMINI_TEXT_MODEL || "gemini-3.8-flash",
  GEMINI_TEXT_MODEL_FAST: process.env.GEMINI_TEXT_MODEL_FAST || process.env.GEMINI_TEXT_MODEL || "gemini-3.8-flash",
  GEMINI_IMAGE_MODEL: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
  OPENAI_API_KEY,
  OPENAI_TEXT_MODEL: process.env.OPENAI_TEXT_MODEL || "gpt-6.1-terra",
  OPENAI_TEXT_MODEL_FAST: process.env.OPENAI_TEXT_MODEL_FAST || "gpt-6-luna",
  OPENAI_IMAGE_MODEL: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2",
  OPENAI_IMAGE_QUALITY: process.env.OPENAI_IMAGE_QUALITY || "medium",
  // Image sources in order of preference: openai, gemini, pexels, codex (codex = local Codex CLI login only)
  IMAGE_PROVIDERS: (CLOUD_ROUTINE ? 'session' : process.env.IMAGE_PROVIDERS || "openai,gemini").split(",").map((p) => p.trim().toLowerCase()).filter(Boolean),
  IMAGE_STYLE_PATH: path.join(TEAM_ROOT, "data", "image-style.json"),

  SANITY_PROJECT_ID: process.env.SANITY_PROJECT_ID || "uakgkw7x",
  SANITY_DATASET: process.env.SANITY_DATASET || "production",
  SANITY_API_TOKEN: process.env.SANITY_API_TOKEN || "",

  SITE_URL: process.env.SITE_URL || "https://isocertificationconsultants.ca",

  RESEND_API_KEY: process.env.RESEND_API_KEY || "",
  REPORT_EMAIL: process.env.REPORT_EMAIL || "info@isocertificationconsultants.ca",

  PEXELS_API_KEY: process.env.PEXELS_API_KEY || "",
  GEMINI_API_KEY,

  LEADFEEDER_API_KEY: process.env.LEADFEEDER_API_KEY || "",
  LEADFEEDER_ID: process.env.LEADFEEDER_ID || "",
  RB2B_PIXEL_ID: process.env.RB2B_PIXEL_ID || "",
  RB2B_WEBHOOK_SECRET: process.env.RB2B_WEBHOOK_SECRET || "",
  SERPAPI_KEY: process.env.SERPAPI_KEY || "",
  GROQ_API_KEY: process.env.GROQ_API_KEY || "",

  LINKEDIN_CLIENT_ID: process.env.LINKEDIN_CLIENT_ID || "",
  LINKEDIN_CLIENT_SECRET: process.env.LINKEDIN_CLIENT_SECRET || "",
  LINKEDIN_ACCESS_TOKEN: process.env.LINKEDIN_ACCESS_TOKEN || "",
  LINKEDIN_PERSON_ID: process.env.LINKEDIN_PERSON_ID || "",

  GA4_PROPERTY_ID: process.env.GA4_PROPERTY_ID || "",
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || "",
  GOOGLE_REFRESH_TOKEN: process.env.GOOGLE_REFRESH_TOKEN || "",

  PAGES: [
    "/",
    "/about",
    "/services",
    "/services/iso-9001",
    "/services/iso-14001",
    "/services/iso-45001",
    "/services/iso-13485",
    "/services/iso-27001",
    "/services/iso-22000",
    "/services/iatf-16949",
    "/services/as9100",
    "/services/iso-22301",
    "/services/iso-17025",
    "/industries",
    "/industries/manufacturing",
    "/industries/construction",
    "/industries/healthcare-medical-devices",
    "/industries/food-beverage",
    "/industries/oil-gas-energy",
    "/industries/mining-natural-resources",
    "/industries/aerospace-defence",
    "/industries/automotive",
    "/process",
    "/blog",
    "/contact",
  ],
};
