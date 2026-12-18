const fs = require("fs");
const path = require("path");
const { claudeCallFast: claudeCall } = require("../shared/claude");
const { log } = require("../shared/logger");
const { KEYWORD_QUEUE_PATH } = require("../shared/config");
const { listPosts, slugify, slugExists, keywordCovered } = require("../shared/contentStore");
const { hasPlatformTopicIntent, isPlatformFirstTitle } = require("./platformTopicIntent");

const QUEUE_PATH = KEYWORD_QUEUE_PATH;

// Standards the blog does not cover (docs/knowledge-base/decisions.md).
const EXCLUDED_TOPIC_RE = /\bas\s?-?9100\b|\b27001\b/i;

const CURRENT_YEAR = new Date().getFullYear();

const ARTICLE_TYPES = [
  "deep-guide",      // Comprehensive how-to
  "comparison",      // Standard vs standard or approach vs approach
  "checklist",       // Numbered actionable items
  "industry-spotlight", // Deep dive into one industry's ISO challenges
  "myth-buster",     // Debunk 5-7 common misconceptions
  "trend-opinion",   // Emerging trends, future-looking
  "how-to",          // Tactical step-by-step (7 steps or fewer)
];

const ONTARIO_CITIES = [
  "Toronto", "Mississauga", "Hamilton", "Brampton", "Kitchener",
  "Windsor", "London", "Ottawa", "Oakville", "Burlington",
  "Guelph", "Cambridge", "Barrie", "Oshawa", "Markham",
];

const SYSTEM_PROMPT = `You are an SEO keyword researcher for quality management software and workflow automation for Canadian manufacturers. Pick the best software-intent keyword and article type for today's blog post.

First identify what the buyer wants to do in the ICC platform. Lead the title and outline with the software, automation, or buying decision, then show its practical benefit. Use a supported workflow such as document approvals, audit evidence, instrument calibration, inspections or corrective actions. An ISO or IATF standard can give context after the platform angle. Do not promise that software makes certification decisions or replaces accountable sign-offs. Include a direct buyer question in the outline, a real workflow the article can walk through and a concrete reason to see a demo.

CRITICAL: The current year is ${CURRENT_YEAR}. Year references should use ${CURRENT_YEAR} where natural — but do NOT force "${CURRENT_YEAR}" into every title.

═══ ARTICLE TYPES — You must pick one ═══

1. deep-guide — Comprehensive how-to covering a topic in depth (5-6 sections)
2. comparison — Manual vs software-assisted work, or two workflow approaches (side-by-side with decision framework)
3. checklist — 7-12 numbered actionable items with explanations
4. industry-spotlight — Deep dive into what quality software can do for one industry's workflow
5. myth-buster — Debunk 5-7 misconceptions about quality software and automation
6. trend-opinion — Explain a quality software trend and what a buyer can verify
7. how-to — Tactical step-by-step guide (5-7 clear steps)

Never propose a case study, client story or "journey" of a named company — the site does not publish invented companies or results.

═══ TITLE RULES — CRITICAL ═══

BANNED title patterns (DO NOT USE):
- "[Topic]: Complete Guide for ${CURRENT_YEAR}" — BANNED
- "[Topic]: Complete [Adjective] Guide" — BANNED
- Any title with the word "Complete" if it appeared in last 7 titles
- Titles must NOT all end with "for ${CURRENT_YEAR}" — vary placement or omit year

Title MUST match the article type:
- myth-buster: "5 QMS Automation Myths That Keep Quality Teams on Spreadsheets"
- checklist: "Internal Audit Software: 7 Checks to Run Before You Buy"
- how-to: "How to Automate Drawing Approvals on the Shop Floor"
- comparison: "Calibration Management Software vs Spreadsheets: What Changes on the Floor?"
- industry-spotlight: "QMS Software for Machine Shops: Stop Chasing Paperwork"
- trend-opinion: "Quality Workflow Automation: What Still Needs a Person to Sign Off?"
- deep-guide: "Corrective Action Software: From Containment to a Verified Fix"

═══ GEOGRAPHIC FOCUS — Ontario (Month 1) ═══

For city-specific content, use Ontario cities: ${ONTARIO_CITIES.join(", ")}.
Not every article needs a city — process-focused topics can be geographically neutral.
When using a city, rotate — no city used more than once in last 10 articles.

═══ TARGET MARKET ═══

Ontario manufacturers, automotive suppliers, medical device companies, food manufacturers, construction firms.

You must NEVER pick a keyword that has already been published.
"primaryKeyword" must be copied character-for-character from the available list.
The title must contain the significant words of the primary keyword.
Put the software keyword or workflow phrase before every mention of ISO, IATF, or certification, even when the standard is part of the search keyword.
The meta description must be 125-155 characters, contain the significant words of the primary keyword, and use no first person (no we, our, us).
FAQ questions must be phrased in the second or third person ("How long does...", "Does a shop need...") — never "we" or "our".

Return JSON:
{
  "primaryKeyword": "the exact keyword from the queue",
  "secondaryKeywords": ["3-5 related subtopics written as normal capitalized phrases (e.g. \"Audit schedule and frequency\") — topics the article should cover, never phrases to paste in"],
  "articleType": "one of: deep-guide|comparison|checklist|industry-spotlight|myth-buster|trend-opinion|how-to",
  "searchIntent": "informational|commercial|transactional",
  "recommendedWordCount": 1900,
  "title": "creative, varied title matching the article type — NOT 'Complete Guide for ${CURRENT_YEAR}'",
  "metaDescription": "125-155 char meta description with primary keyword",
  "h2Structure": ["H2 headings matching the article type structure"],
  "faqQuestions": ["5 People Also Ask style questions"],
  "targetCity": "Ontario city or null if geographically neutral",
  "reasoning": "1-2 sentences on why this keyword AND article type were chosen today"
}`;

const MEGA_SYSTEM_PROMPT = `You are an expert SEO strategist specializing in Canadian ISO consulting for manufacturing. Your job is to select the best topic for a comprehensive mega-article (18,000-20,000 words, 9-10 chapters).

CRITICAL: The current year is ${CURRENT_YEAR}. All references must use ${CURRENT_YEAR}.

MEGA-ARTICLE TOPIC SELECTION CRITERIA:
1. Problem-solving topics that quality managers and plant directors search for at 11pm
2. Implementation guides that walk through a real process step-by-step
3. Comparison/decision topics where buyers need help choosing between standards
4. Industry-specific deep-dives that address sector-specific regulatory requirements
5. Topics with enough depth for exactly 9-10 chapters (each 2,000-2,200 words)

AVOID these topic types for mega-articles:
- City-specific consultant searches (too thin for 18,000 words)
- Simple cost/pricing topics (good for regular articles, not mega)
- Single-clause explanations (too narrow)

Target market: Canadian manufacturers, automotive suppliers, medical device companies, food manufacturers, aerospace companies, construction firms.

You must NEVER pick a topic that overlaps significantly with already-published articles.

Return JSON:
{
  "primaryKeyword": "the core keyword for this mega-article",
  "secondaryKeywords": ["8-12 related keywords to distribute across chapters"],
  "searchIntent": "informational|commercial",
  "articleType": "implementation-guide|comparison|industry-deep-dive|problem-solving|complete-guide",
  "targetAudience": "specific audience segment for this article",
  "topicContext": "2-3 sentences explaining the angle and why this topic needs 18,000-20,000 words across 9-10 chapters",
  "title": "SEO-optimized mega-article title with primary keyword and ${CURRENT_YEAR}",
  "metaDescription": "155-char meta description with primary keyword",
  "reasoning": "2-3 sentences on why this is the best mega-article topic right now"
}`;

function loadQueue() {
  return JSON.parse(fs.readFileSync(QUEUE_PATH, "utf-8"));
}

// The published posts are the record of what has been covered.
function loadPublished() {
  return listPosts();
}

function isExcludedTopic(text) {
  return EXCLUDED_TOPIC_RE.test(text || "");
}

function availableKeywords() {
  const { queue } = loadQueue();
  const publishedKeywords = new Set(loadPublished().map((a) => (a.primaryKeyword || "").toLowerCase()));
  return queue.filter((k) => !publishedKeywords.has(k.toLowerCase()) && !isExcludedTopic(k));
}

function parseJSONReply(raw) {
  const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Keyword researcher returned no JSON");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function platformTitleFallback(title, keyword, titleCoversKeyword) {
  const [opening, angle] = title.split(/:\s+|\s+[–—]\s+/, 2);
  if (titleCoversKeyword && angle && isPlatformFirstTitle(angle)) {
    return `${angle}: ${opening}`;
  }
  if (!isPlatformFirstTitle(keyword)) return null;

  const lead = keyword.replace(/\b[a-z][a-z0-9]*\b/gi, word =>
    /^(qms|capa|ncr|scar|edms|spc|msa)$/i.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1));
  if (!titleCoversKeyword) return `${lead}: What to Verify Before You Buy`;
  const keywordStart = title.toLowerCase().indexOf(keyword.toLowerCase());
  if (keywordStart > 0) {
    const context = title.slice(0, keywordStart).replace(/\b(?:with|using|through|via)\s*$/i, "").trim();
    const suffix = title.slice(keywordStart + keyword.length).trimEnd();
    if (context && !suffix.trimStart().startsWith(":")) return `${lead}${suffix}: ${context}`;
  }
  return `${lead}: ${angle || "What to Verify Before You Buy"}`;
}

async function pickKeyword(options = {}) {
  const native = Object.hasOwn(options, 'nativeProposal');
  if (native) {
    const proposal = options.nativeProposal;
    const keys = ['primaryKeyword', 'secondaryKeywords', 'articleType', 'searchIntent', 'recommendedWordCount', 'title', 'metaDescription', 'h2Structure', 'faqQuestions', 'targetCity', 'reasoning', 'slug'];
    const nonempty = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 300 && !/[\r\n\x00-\x1f]/.test(value);
    const strings = value => Array.isArray(value) && value.length <= 12 && value.every(nonempty);
    if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal) ||
        Object.keys(proposal).some(key => !keys.includes(key)) ||
        !nonempty(proposal.primaryKeyword) || !nonempty(proposal.title) ||
        !nonempty(proposal.metaDescription) || !ARTICLE_TYPES.includes(proposal.articleType) ||
        !['informational', 'commercial', 'transactional'].includes(proposal.searchIntent) ||
        !strings(proposal.secondaryKeywords) || !strings(proposal.h2Structure) || !proposal.h2Structure.length ||
        !strings(proposal.faqQuestions) || proposal.faqQuestions.length !== 5 ||
        (proposal.targetCity != null && !ONTARIO_CITIES.includes(proposal.targetCity)) ||
        (proposal.recommendedWordCount != null && proposal.recommendedWordCount !== 1900) ||
        (proposal.reasoning != null && !nonempty(proposal.reasoning)) ||
        (proposal.slug != null && proposal.slug !== slugify(proposal.title))) {
      throw new Error('Invalid native keyword proposal shape');
    }
  }
  log("keywordResearcher", "pick", "selecting today's keyword");

  const published = loadPublished();
  const available = availableKeywords().filter(hasPlatformTopicIntent);

  if (available.length < 14) {
    log("keywordResearcher", "LOW-QUEUE", `only ${available.length} software or automation keywords left — use Scout to replenish the queue`);
  }

  if (available.length === 0) {
    throw new Error("No unpublished software or automation keywords are available for the daily blog; replenish the queue through Scout.");
  }

  // Analyze recent topics to enforce standard diversity
  const recentKeywords = published.slice(-7).map((a) => a.primaryKeyword || "");
  const recentStandards = recentKeywords.map((k) => {
    if (/9001/.test(k)) return "ISO 9001";
    if (/14001/.test(k)) return "ISO 14001";
    if (/45001/.test(k)) return "ISO 45001";
    if (/13485/.test(k)) return "ISO 13485";
    if (/27001/.test(k)) return "ISO 27001";
    if (/22000/.test(k)) return "ISO 22000";
    if (/16949|iatf/.test(k)) return "IATF 16949";
    if (/as9100|as 9100/.test(k)) return "AS9100";
    if (/22301/.test(k)) return "ISO 22301";
    if (/17025/.test(k)) return "ISO 17025";
    if (/audit/.test(k)) return "Auditing";
    if (/consultant/.test(k)) return "Consulting";
    return "General";
  });
  const recentTopicCounts = {};
  for (const s of recentStandards) recentTopicCounts[s] = (recentTopicCounts[s] || 0) + 1;
  const overrepresented = Object.entries(recentTopicCounts).filter(([, c]) => c >= 2).map(([s]) => s);

  // Article type diversity — no more than 2 of same type in last 7
  const recentTypes = published.slice(-7).map((a) => a.articleType).filter(Boolean);
  const typeCounts = {};
  for (const t of recentTypes) typeCounts[t] = (typeCounts[t] || 0) + 1;
  const overusedTypes = Object.entries(typeCounts).filter(([, c]) => c >= 2).map(([t]) => t);

  // Title diversity — check if "Complete" was used recently
  const recentTitles = published.slice(-7).map((a) => a.title);
  const completeUsedRecently = recentTitles.some((t) => /complete/i.test(t));

  // City diversity — no city repeated in last 10
  const recentCities = published.slice(-10).map((a) => a.targetCity).filter(Boolean);

  const userPrompt =
    `Available keywords (${available.length} remaining):\n${available.map((k, i) => `${i + 1}. ${k}`).join("\n")}\n\nAlready published (${published.length} articles, last 7 shown):\n${published.slice(-7).map((a) => `- [${a.articleType || "deep-guide"}] ${a.primaryKeyword}: "${a.title}"`).join("\n") || "None yet"}\n\n═══ DIVERSITY RULES (HARD) ═══\n\nSTANDARD ROTATION: These standards appeared 2+ times in last 7 — DO NOT pick: ${overrepresented.join(", ") || "none"}\n\nARTICLE TYPE ROTATION: These types appeared 2+ times in last 7 — DO NOT pick: ${overusedTypes.join(", ") || "none"}. Available types: ${ARTICLE_TYPES.join(", ")}\n\nTITLE RULE: ${completeUsedRecently ? 'The word "Complete" was used in a recent title — DO NOT use "Complete" in your title.' : '"Complete" not used recently, but still avoid the "[Topic]: Complete Guide for [Year]" pattern.'}\n\nCITY ROTATION: These cities were used in last 10 articles — DO NOT reuse: ${recentCities.join(", ") || "none"}. Ontario cities to choose from: ${ONTARIO_CITIES.join(", ")}. Or use null for geographically neutral topics.\n\nReturn ONLY valid JSON.`;

  // The pick has to be a real queue entry (otherwise it is never marked used and
  // the topic repeats) and must not collide with a published slug.
  let result;
  let problem = "";
  for (let attempt = 1; attempt <= (native ? 1 : 2); attempt++) {
    if (native) result = { ...options.nativeProposal };
    else {
      const raw = await claudeCall(
        SYSTEM_PROMPT,
        problem ? `${userPrompt}\n\nYOUR PREVIOUS ANSWER WAS REJECTED: ${problem} Fix that and answer again.` : userPrompt,
        4096
      );
      result = parseJSONReply(raw);
    }

    const picked = String(result.primaryKeyword || "").trim().toLowerCase();
    const queued = available.find((k) => k.toLowerCase() === picked);
    result.slug = slugify(result.title);

    if (!queued) problem = `"${result.primaryKeyword}" is not in the available keyword list.`;
    else if (isExcludedTopic(result.title)) problem = "AS9100 and ISO 27001 are not covered on the blog.";
    else if (result.slug.length < 6) problem = "The title is too short to form a URL.";
    else if (slugExists(result.slug)) problem = `The title produces the URL "${result.slug}", which is already published. Use a different title.`;
    else {
      const problems = [];
      const titleCoversKeyword = keywordCovered(queued, result.title);
      const titleLeadsWithPlatform = isPlatformFirstTitle(result.title);
      const description = result.metaDescription;
      if (typeof description !== "string") {
        problems.push("The meta description must be text with 120–160 characters.");
      } else {
        if (description.length < 120 || description.length > 160) {
          problems.push(`The meta description must contain 120–160 characters (received ${description.length}).`);
        }
        if (!keywordCovered(queued, description)) problems.push("The meta description must cover the primary keyword.");
        if (!isPlatformFirstTitle(description)) problems.push("Lead the meta description with the software or automation workflow.");
        if (!require("./contentQA").checkVoice([{ _type: "block", children: [{ text: description }] }]).pass) {
          problems.push("The meta description must not use first-person voice.");
        }
      }
      if (!titleLeadsWithPlatform || !titleCoversKeyword) {
        const repaired = !native && attempt === 2 && problems.length === 0
          ? platformTitleFallback(result.title, queued, titleCoversKeyword) : null;
        const repairedSlug = slugify(repaired);
        if (repaired && isPlatformFirstTitle(repaired) && keywordCovered(queued, repaired)
          && !isExcludedTopic(repaired) && repairedSlug.length >= 6 && !slugExists(repairedSlug)) {
          result.title = repaired;
          result.slug = repairedSlug;
          log("keywordResearcher", "title-repaired", "reordered the headline before freezing the brief");
        } else {
          if (!titleCoversKeyword) problems.unshift(`The title must cover "${queued}". Include the significant words in a natural headline.`);
          if (!titleLeadsWithPlatform) problems.unshift("Lead the title with the software or automation workflow before any standard or certification reference.");
        }
      }
      if (native && result.targetCity && recentCities.some(city => city.toLowerCase() === result.targetCity.toLowerCase())) problems.push('The target city was recently used.');
      problem = problems.join(" ");
      if (!problem) {
        result.primaryKeyword = queued;
        break;
      }
    }
    log("keywordResearcher", "pick-rejected", problem);
  }
  if (problem) throw new Error(`Keyword pick failed: ${problem}`);

  result.secondaryKeywords = Array.isArray(result.secondaryKeywords) ? result.secondaryKeywords : [];
  result.h2Structure = Array.isArray(result.h2Structure) ? result.h2Structure : [];
  result.faqQuestions = Array.isArray(result.faqQuestions) ? result.faqQuestions : [];
  if (result.articleType === "case-study") result.articleType = "deep-guide";

  log("keywordResearcher", "picked", `"${result.primaryKeyword}" — ${result.reasoning}`);
  return result;
}

async function pickMegaKeyword() {
  log("keywordResearcher", "pick-mega", "selecting topic for mega-article");

  const published = loadPublished();
  const publishedKeywords = new Set(published.map((a) => a.primaryKeyword));
  const publishedTitles = published.map((a) => a.title);

  const available = availableKeywords();

  // Also include mega-specific keywords not in the regular queue
  const megaTopics = [
    "how to implement iso 9001 manufacturing canada",
    "iso audit preparation guide manufacturers",
    "iso 9001 vs iatf 16949 vs as9100 comparison",
    "building quality management system that works",
    "scar corrective action 8d methodology suppliers",
    "iso certification food beverage manufacturers canada",
    "internal audit program iso manufacturers",
    "iso 14001 vs iso 45001 canadian manufacturers",
    "iso 27001 information security manufacturing canada",
    "iatf 16949 automotive quality certification canada",
    "as9100 aerospace quality certification canada",
    "iso 22000 food safety management canada",
    "iso documentation system manufacturing guide",
    "iso risk based thinking implementation manufacturing",
    "supplier quality management iso canada",
    "iso continuous improvement kaizen manufacturing",
  ];

  const allTopics = [...new Set([...available, ...megaTopics])].filter(
    (t) => !publishedKeywords.has(t)
  );

  if (allTopics.length === 0) {
    throw new Error("No mega-article topics available");
  }

  const raw = await claudeCall(
    MEGA_SYSTEM_PROMPT,
    `Available topics (${allTopics.length}):\n${allTopics.map((k, i) => `${i + 1}. ${k}`).join("\n")}\n\nAlready published (${published.length} articles):\n${publishedTitles.map((t) => `- ${t}`).join("\n") || "None yet"}\n\nPick the best topic for an 18,000-20,000 word mega-article with exactly 9-10 chapters (2,000-2,200 words each). Consider what would provide the most SEO value and topical authority. Return ONLY valid JSON.`,
    2048
  );

  const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const result = JSON.parse(cleaned.slice(start, end + 1));

  // Attach published titles for outline architect to avoid overlap
  result.publishedTitles = publishedTitles;

  log("keywordResearcher", "picked-mega", `"${result.primaryKeyword}" — ${result.reasoning}`);
  return result;
}

function addKeyword(keyword) {
  const data = loadQueue();
  if (data.queue.includes(keyword)) {
    return { added: false, reason: "already in queue" };
  }
  data.queue.push(keyword);
  fs.writeFileSync(QUEUE_PATH, JSON.stringify(data, null, 2) + "\n");
  log("keywordResearcher", "add-keyword", keyword);
  return { added: true, keyword };
}

function getQueueStatus() {
  const { queue } = loadQueue();
  const published = loadPublished();
  const remaining = availableKeywords().filter(hasPlatformTopicIntent);
  return { total: queue.length, published: published.length, remaining: remaining.length, next: remaining.slice(0, 14) };
}

// Guides share this researcher while keeping their software queue and eligibility
// rules separate from the blog's standards/city rotation.
const guideTopics = require('../shared/guideTopics');

function guideResearchQueries(topic) {
  const keyword = topic.primaryKeyword || topic.topic;
  return [
    { purpose: 'workflow', query: `${keyword} workflow implementation evaluation`, domains: ['nist.gov', 'iso.org'] },
    { purpose: 'standard-context', query: `${keyword} documented information quality management guidance`, domains: ['iso.org'] },
    { purpose: 'canadian-context', query: `${keyword} Canadian manufacturing quality operations guidance`, domains: ['canada.ca', 'scc-ccn.ca'] },
    { purpose: 'verified-capabilities', query: `${topic.topic} ${(topic.moduleSlugs || []).join(' ')} ICC software`, domains: ['isocertificationconsultants.ca'] },
  ];
}

module.exports = { pickKeyword, pickMegaKeyword, addKeyword, getQueueStatus, isExcludedTopic,
  ...guideTopics, guideResearchQueries };
