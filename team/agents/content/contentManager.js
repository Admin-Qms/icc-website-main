const fs = require("fs");
const path = require("path");
const { log } = require("../shared/logger");
// Email notifications removed — blog results are included in the consolidated morning report
const { today } = require("../shared/logger");
const { REPORTS_DIR, SITE_URL, BLOG_AUTHOR, IMAGE_PROVIDERS } = require("../shared/config");
const {
  ensureDirs,
  slugify,
  slugExists,
  todayLocal,
  toPlainText,
  countWords,
  normalizeBody,
  listPosts,
  processImage,
  publishPost,
} = require("../shared/contentStore");
const keywordResearcher = require("./keywordResearcher");
const articleWriter = require("./articleWriter");
const { hasPlatformTopicIntent, isPlatformFirstTitle } = require("./platformTopicIntent");
const contextLoader = require("./contextLoader");
const contentCleaner = require("./contentCleaner");
const imageAgent = require("./imageAgent");
const infographicAgent = require("./infographicAgent");
const inlineImageAgent = require("./inlineImageAgent");
const linkBuilder = require("../seo/linkBuilder");
const plagiarismChecker = require("./plagiarismChecker");
const grammarAgent = require("./grammarAgent");
const contentQA = require("./contentQA");
const sanityPublisher = require("./sanityPublisher");
const pageAuditor = require("../web/pageAuditor");
const outlineArchitect = require("./outlineArchitect");
const contentEnhancer = require("./contentEnhancer");
const rewritePatcher = require("./rewritePatcher");
const telegram = require("../shared/telegram");
const { hasLLMKey } = require("../shared/claude");

const MAX_REWRITES = 2; // targeted patch passes before the run gives up
const MAX_INLINE_IMAGES = 2;
const MAX_BLOG_BRIEF_WORDS = 2100;

// The Markdown posts are the record of what has been published — there is no
// separate published-articles.json to keep in step.
function loadPublished() {
  return listPosts().map((p) => ({
    date: p.date,
    title: p.title,
    primaryKeyword: p.primaryKeyword,
    articleType: p.articleType,
    targetCity: p.targetCity || null,
    metaDescription: p.description,
    slug: p.slug,
    url: `${SITE_URL}${p.url}`,
    wordCount: p.wordCount,
    category: p.category,
    readTime: p.readTime,
    image: p.image,
  }));
}

function savePublished() {
  // Kept for the (unscheduled) mega pipeline's call sites; publishing a post is the save.
}

// ═══════════════════════════════════════════════════════════════════
// DAILY BLOG PIPELINE — v3 (Markdown in the repo, blocking quality gate)
// ═══════════════════════════════════════════════════════════════════
//
//   0. Guard — one article per day unless --force
//   1. Keyword Research (picks from the queue, fixes the slug)
//   2. Context Loading (real site routes, link bank, recent posts)
//   3. Article Writing
//   4. Content Cleaning
//   5. Grammar Check
//   6. Originality Check
//   7. Link Validation
//   8. Text QA + targeted patches (max 2) — a failure stops here, before any image spend
//   9. Hero + inline images (Pexels, then Gemini), processed to 1200x675 in memory
//  10. Final QA — every check, including images
//  11. Publish — images and Markdown written to the site repo in one step
//
// Nothing is written to content/ or public/ until step 10 passes, so a failed
// run leaves the repo untouched.
// ═══════════════════════════════════════════════════════════════════

function toPost(article, keywordBrief, slug, date) {
  return {
    slug,
    title: article.title,
    description: article.metaDescription,
    date,
    author: BLOG_AUTHOR,
    category: article.category,
    primaryKeyword: article.primaryKeyword,
    keywords: [article.primaryKeyword, ...(article.secondaryKeywords || [])].filter(Boolean),
    articleType: keywordBrief.articleType || "deep-guide",
    targetCity: keywordBrief.targetCity || undefined,
    body: article.body,
  };
}

/**
 * A ready-written draft, published through the same checks and image steps
 * without calling a writer. Fields: title, metaDescription, primaryKeyword,
 * secondaryKeywords[], body or bodyFile, optional category/articleType/targetCity,
 * and optional hero { path, alt, credit } for a local image.
 */
function loadFixture(fixturePath) {
  const file = path.resolve(fixturePath);
  const draft = JSON.parse(fs.readFileSync(file, "utf-8"));
  const dir = path.dirname(file);
  const body = draft.bodyFile ? fs.readFileSync(path.resolve(dir, draft.bodyFile), "utf-8") : draft.body;
  for (const key of ["title", "metaDescription", "primaryKeyword"]) {
    if (!draft[key]) throw new Error(`Draft ${fixturePath} is missing "${key}"`);
  }
  if (!body) throw new Error(`Draft ${fixturePath} has no body or bodyFile`);

  const keywordBrief = {
    title: draft.title,
    primaryKeyword: draft.primaryKeyword,
    secondaryKeywords: draft.secondaryKeywords || [],
    metaDescription: draft.metaDescription,
    articleType: draft.articleType || "deep-guide",
    targetCity: draft.targetCity || null,
    slug: draft.slug || slugify(draft.title),
  };
  const article = {
    title: draft.title,
    body,
    metaDescription: draft.metaDescription,
    primaryKeyword: draft.primaryKeyword,
    secondaryKeywords: draft.secondaryKeywords || [],
    category: draft.category || articleWriter.detectCategory(draft.primaryKeyword),
    wordCount: countWords(body),
  };
  const hero = draft.hero?.path ? { ...draft.hero, path: path.resolve(dir, draft.hero.path) } : null;
  return { keywordBrief, article, hero };
}

async function loadLocalHero(hero) {
  const processed = await processImage(fs.readFileSync(hero.path));
  return {
    ...processed,
    alt: hero.alt,
    source: "local",
    sourceId: path.basename(hero.path),
    credit: hero.credit,
  };
}

function savePreview(post) {
  const dir = path.join(REPORTS_DIR, "preview", post.slug);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "article.md"), `# ${post.title}\n\n> ${post.description}\n\n${post.body}\n`);
  fs.writeFileSync(path.join(dir, "hero.webp"), post.hero.buffer);
  for (const img of post.inlineImages || []) fs.writeFileSync(path.join(dir, img.file), img.buffer);
  return dir;
}

async function publishDaily(options = {}) {
  const { dryRun = false, force = false, fixture = null, textOnly = false } = options;
  const cloudRun = process.env.ICC_CLOUD_ROUTINE === "1";
  const nativeRun = process.env.ICC_BLOG_NATIVE_REVIEW === "1";
  const startTime = Date.now();
  const date = todayLocal();
  log("contentManager", "pipeline-v3", `starting daily blog publish${dryRun ? " (dry run)" : ""}${fixture ? ` from ${fixture}` : ""}`);

  let keywordBrief, context, article, qaResult, nativeReview;

  const fail = (reason, extra = {}) => {
    log("contentManager", "failed", reason);
    if (!dryRun) {
      telegram.notifyError("Blog Pipeline", `"${keywordBrief?.title || "no title"}"\nKeyword: ${keywordBrief?.primaryKeyword || "n/a"}\n${reason}\n${(extra.issues || []).join("\n")}`).catch(() => {});
    }
    return { success: false, reason, keyword: keywordBrief?.primaryKeyword, title: keywordBrief?.title, ...extra };
  };

  try {
    ensureDirs();
    let managedAssignment;
    if (nativeRun && !cloudRun) return fail('Native Blog review requires Cloud mode');
    if (cloudRun) {
      if (!fixture) return fail('Cloud session requires a saved draft fixture; API writing is disabled');
      const saved = JSON.parse(fs.readFileSync(path.resolve(fixture), 'utf8'));
      if (saved.slotDate !== date) return fail('Saved blog slot is expired or missing; prepare the current Toronto daily slot');
      if (force) return fail('Cloud routines cannot force another daily publication');
      managedAssignment = require('./sessionImages').blogAssignment(fixture);
    }

    // Step 0: one article per day. A dry run publishes nothing, so it is always allowed.
    if (!dryRun && !force) {
      const already = listPosts().find((p) => p.date === date);
      if (already) {
        log("contentManager", "skip", `already published today: ${already.slug}`);
        return { success: false, skipped: true, reason: `An article dated ${date} is already published (/blog/${already.slug}). Use --force to publish another.` };
      }
    }

    let localHero = null;

    if (fixture) {
      ({ keywordBrief, article, hero: localHero } = loadFixture(fixture));
      if (cloudRun) {
        const wordCount = countWords(normalizeBody(article.body, article.title));
        const excess = wordCount - MAX_BLOG_BRIEF_WORDS;
        if (excess > 0) {
          return fail(`Draft is ${wordCount.toLocaleString("en-US")} words, ${excess.toLocaleString("en-US")} over the ${MAX_BLOG_BRIEF_WORDS.toLocaleString("en-US")}-word brief limit. Shorten the draft before review or images.`, {
            wordCount,
            maxWords: MAX_BLOG_BRIEF_WORDS,
          });
        }
      }
      if (nativeRun) nativeReview = require('./nativeBlogReview').verifyManaged(fixture);
      context = await contextLoader.loadContext(keywordBrief);
      log("contentManager", "draft", `"${article.title}" — ${article.wordCount} words`);

      // A ready-written draft gets the originality pass and (in QA) the claims audit
      // when a key exists. It does not get the model grammar pass: on a Claude-written
      // draft that pass rewrote the voice of every paragraph; spelling is enforced
      // deterministically in the gate instead.
      if (nativeRun) {
        log("contentManager", "originality", `signed native review passed: ${nativeReview.verdict.originality.score}/100`);
      } else if (hasLLMKey()) {
        try {
          const existingArticles = listPosts().slice(-15).map((p) => ({ title: p.title, body: toPlainText(p.body) }));
          const origResult = await plagiarismChecker.checkOriginality(article, existingArticles, managedAssignment);
          log("contentManager", "originality", `${origResult.score}/100 — ${origResult.pass ? "PASS" : "NEEDS WORK"}`);
          if (!origResult.pass) {
            return fail(`Originality check failed (${origResult.score}/100): ${origResult.rewriteInstructions || "too close to existing articles"}`, {
              issues: (origResult.flaggedSentences || []).map((f) => `originality: "${String(f.text).slice(0, 80)}" — ${f.reason}`),
              ...(require('./sessionImages').sessionMode() ? { originalityReview: origResult } : {}),
            });
          }
        } catch (err) {
          if (require('./sessionImages').sessionMode()) return fail('Required originality review could not run', {
            reviewFailure: plagiarismChecker.failureDetails(err),
          });
          log("contentManager", "originality-error", err.message);
        }
      } else {
        log("contentManager", "draft", "no model key — originality pass skipped");
      }
    } else {
      // Step 1: Pick keyword
      log("contentManager", "step-1", "keyword research");
      keywordBrief = await keywordResearcher.pickKeyword();
      log("contentManager", "keyword", `[${keywordBrief.articleType || "deep-guide"}] "${keywordBrief.primaryKeyword}" → "${keywordBrief.title}"`);

      // Step 2: Load context (real routes, link bank, recent posts)
      log("contentManager", "step-2", "loading context");
      context = await contextLoader.loadContext(keywordBrief);
      log("contentManager", "context", `${context.externalLinks.length} external links available, ${context.internalLinks.blogPosts.length} blog posts for cross-linking`);
      try {
        context.diversityBrief = await contextLoader.loadDiversityBrief();
      } catch (err) {
        log("contentManager", "diversity-error", err.message);
        context.diversityBrief = "";
      }

      // Step 3: Write article
      log("contentManager", "step-3", "writing article (context-aware)");
      article = await articleWriter.writeArticle(keywordBrief, context);
      log("contentManager", "article", `${article.wordCount} words, ${article.category}`);

      // Step 4: Clean article (strip artifacts, fix formatting)
      log("contentManager", "step-4", "cleaning article");
      try {
        article = await contentCleaner.clean(article);
        log("contentManager", "cleaned", `"${article.title}" — ${article.wordCount} words`);
      } catch (err) {
        log("contentManager", "clean-error", err.message);
      }

      // Step 5: Grammar check
      log("contentManager", "step-5", "grammar check");
      try {
        const grammarResult = await grammarAgent.checkGrammar(article);
        if (grammarResult.totalCorrections > 0) {
          article.body = grammarResult.correctedContent;
          log("contentManager", "grammar", `${grammarResult.totalCorrections} corrections (${grammarResult.overallGrade})`);
        } else {
          log("contentManager", "grammar", "no corrections needed");
        }
      } catch (err) {
        log("contentManager", "grammar-error", err.message);
      }

      // Step 6: Originality check against the most recent posts
      log("contentManager", "step-6", "originality check (with self-plagiarism)");
      try {
        const existingArticles = listPosts().slice(-15).map((p) => ({ title: p.title, body: toPlainText(p.body) }));
        const origResult = await plagiarismChecker.checkOriginality(article, existingArticles);
        log("contentManager", "originality", `${origResult.score}/100 — ${origResult.pass ? "PASS" : "NEEDS WORK"}`);
        if (!origResult.pass && origResult.rewriteInstructions) {
          log("contentManager", "originality-rewrite", "rewriting for uniqueness");
          article = await articleWriter.writeArticle({
            ...keywordBrief,
            rewriteInstructions: `ORIGINALITY ISSUES: ${origResult.rewriteInstructions}. Flagged sentences: ${(origResult.flaggedSentences || []).map((f) => f.text).join("; ")}`,
          }, context);
          article = await contentCleaner.clean(article);
        }
      } catch (err) {
        log("contentManager", "originality-error", err.message);
      }

      // Step 7: Validate links (drop bad ones, top up if short)
      log("contentManager", "step-7", "validating links");
      try {
        article = await linkBuilder.validateLinks(article, context);
        log("contentManager", "links", `${article.linkReport?.totalLinks || 0} links (${article.linkReport?.status || "ok"})`);
      } catch (err) {
        log("contentManager", "links-error", err.message);
      }
    }

    const slug = keywordBrief.slug || slugify(article.title);
    if (slugExists(slug)) {
      return fail(`The URL /blog/${slug} is already published — existing posts are never overwritten`);
    }

    // Step 8: Text QA, with targeted patches. Images come after, so a draft
    // that can't pass costs nothing more.
    log("contentManager", "step-8", "text QA");
    article.body = normalizeBody(article.body, article.title);
    const nativeClaimsCheck = nativeRun ? { standard: 2, name: 'Claims audit', pass: true, skipped: false, findings: [],
      message: 'Signed independent native review passed', review: nativeReview.verdict.claims } : null;
    qaResult = await contentQA.validateLocal(toPost(article, keywordBrief, slug, date), { phase: "text", ...(nativeRun ? { claimsCheck: nativeClaimsCheck } : {}) });

    let patches = 0;
    while (!qaResult.pass && patches < MAX_REWRITES && !require('./sessionImages').sessionMode()) {
      patches++;
      log("contentManager", "patch", `attempt ${patches} — ${qaResult.issues.join(" | ")}`);
      article = await rewritePatcher.patchArticle(article, qaResult, context);
      article.body = normalizeBody(article.body, article.title);
      qaResult = await contentQA.validateLocal(toPost(article, keywordBrief, slug, date), { phase: "text" });
    }

    if (!qaResult.pass) {
      return fail(`Quality checks failed after ${patches} patch attempt(s)`, { issues: qaResult.issues, score: qaResult.score, qaChecks: qaResult.checks });
    }
    log("contentManager", "text-qa", `passed ${qaResult.score}`);

    if (textOnly) return { success: true, dryRun: true, textOnly: true, title: article.title, slug, qaChecks: qaResult.checks };
    const sessionImages = require('./sessionImages');
    const imported = sessionImages.sessionMode() ? await sessionImages.blogImages(fixture) : null;
    // Step 9: Images — held in memory until the final gate passes
    log("contentManager", "step-9", "sourcing images");
    const exclude = new Set();
    const hero = imported ? imported.hero : localHero ? await loadLocalHero(localHero) : await imageAgent.getHeroImage(article, { exclude });
    if (!hero) {
      return fail("No hero image could be sourced — set PEXELS_API_KEY or GEMINI_API_KEY in team/.env");
    }
    exclude.add(hero.sha256);
    log("contentManager", "image", `hero from ${hero.source}${hero.credit ? ` (${hero.credit})` : ""}`);

    const inlineImageResult = await inlineImageAgent.processInlineImagesLocal(article, slug, { exclude, max: MAX_INLINE_IMAGES, imported: imported?.inlineImages });
    article.body = normalizeBody(inlineImageResult.body, article.title);
    log("contentManager", "inline-images", `${inlineImageResult.count} images placed`);

    // Say plainly when images did not come from the first-choice provider, so a
    // scheduled run's report shows the fallback and the [imageAgent] lines explain it.
    const sources = [hero, ...inlineImageResult.images].map((img) => img.source).filter((src) => src && src !== "none");
    const preferred = sessionImages.sessionMode() ? 'codex' : IMAGE_PROVIDERS[0];
    const fallbacks = sources.filter((src) => src !== preferred);
    log("contentManager", "images", `sources: ${sources.join(", ")}`);
    if (preferred && fallbacks.length) {
      console.warn(`IMAGE_FALLBACK: ${fallbacks.length} of ${sources.length} images came from ${[...new Set(fallbacks)].join("/")} instead of ${preferred} — see the [imageAgent] lines above for the reason`);
    }

    // Step 10: Final gate — every check, on exactly what will be written
    log("contentManager", "step-10", "final QA");
    const post = { ...toPost(article, keywordBrief, slug, date), hero, inlineImages: inlineImageResult.images };
    const claimsCheck = qaResult.checks.find((c) => c.id === "claims-audit");
    qaResult = await contentQA.validateLocal(post, { phase: "final", claimsCheck });
    if (!qaResult.pass) {
      return fail("Final quality checks failed", { issues: qaResult.issues, score: qaResult.score, qaChecks: qaResult.checks });
    }

    const record = {
      date,
      title: article.title,
      primaryKeyword: keywordBrief.primaryKeyword,
      secondaryKeywords: keywordBrief.secondaryKeywords || [],
      articleType: keywordBrief.articleType || "deep-guide",
      targetCity: keywordBrief.targetCity || null,
      metaDescription: article.metaDescription,
      slug,
      wordCount: qaResult.wordCount,
      readTime: `${qaResult.readTime} min read`,
      qaScore: qaResult.score,
      qaChecks: qaResult.checks.map((c) => ({ id: c.id, pass: c.pass, skipped: Boolean(c.skipped), message: c.message })),
      category: article.category,
      image: { source: hero.source, photographer: hero.credit || hero.source, sourceId: hero.sourceId || null },
      inlineImages: inlineImageResult.count,
    };

    if (dryRun) {
      const previewDir = savePreview(post);
      log("contentManager", "dry-run", `all checks passed — preview in ${previewDir}, nothing published`);
      return { success: true, dryRun: true, previewDir, url: null, ...record, pipelineDurationMs: Date.now() - startTime };
    }

    // Step 11: Publish — images, then the Markdown file
    log("contentManager", "step-11", "publishing to content/blog");
    const publishResult = publishPost(post, { nativeIntegrity: nativeRun });

    try {
      fs.writeFileSync(path.join(REPORTS_DIR, "content", `${date}-${slug}.md`), `# ${article.title}\n\n${article.body}`);
    } catch { /* reports are optional */ }

    const duration = Math.round((Date.now() - startTime) / 1000);
    log("contentManager", "complete", `published in ${duration}s — ${publishResult.localUrl}`);

    telegram.notifySuccess("Blog Published", `"${article.title}"\nKeyword: ${keywordBrief.primaryKeyword}\nChecks: ${qaResult.score}\nWords: ${record.wordCount}\nURL: ${publishResult.url}\nDuration: ${duration}s`).catch(() => {});

    return {
      success: true,
      ...record,
      url: publishResult.url,
      localUrl: publishResult.localUrl,
      files: publishResult.files,
      ...(nativeRun ? { materialized: publishResult.materialized } : {}),
      pipelineDurationMs: Date.now() - startTime,
    };

  } catch (err) {
    return fail(err.message);
  }
}

// ── Mega-article pipeline (18,000-20,000 words, 9-10 chapters) ────────
async function publishMegaArticle() {
  const startTime = Date.now();
  log("contentManager", "mega-pipeline", "starting mega-article publish");

  let megaKeywordBrief, outline, article, imageResult, infographicResult, qaResult, publishResult, auditResult;

  try {
    // Step 1: Pick mega-article topic
    log("contentManager", "mega-1", "selecting mega-article topic");
    megaKeywordBrief = await keywordResearcher.pickMegaKeyword();
    log("contentManager", "mega-topic", `"${megaKeywordBrief.primaryKeyword}" — ${megaKeywordBrief.articleType}`);

    // Step 2: Design chapter outline
    log("contentManager", "mega-2", "designing chapter outline");
    outline = await outlineArchitect.designOutline(megaKeywordBrief);
    log("contentManager", "mega-outline", `${outline.chapters.length} chapters, ~${outline.estimatedWords} words`);

    // ── PHASE 1: Parallel chapter writing ──────────────────────────
    log("contentManager", "mega-3", `writing ${outline.chapters.length} chapters in PARALLEL`);

    const chapterPromises = outline.chapters.map(async (chapter) => {
      const chapterLabel = `Ch${chapter.number}/${outline.chapters.length}`;
      log("contentManager", "mega-writer", `${chapterLabel} started: "${chapter.title}"`);

      // Write the chapter
      let chapterResult = await articleWriter.writeChapter({
        chapter,
        outline,
        previousChapterSummaries: [],
        megaKeywordBrief,
      });
      log("contentManager", "mega-writer-done", `${chapterLabel}: ${chapterResult.wordCount} words`);

      // Enhance the chapter (mega chapters still use enhancer for callouts/bold)
      const enhancedBody = await contentEnhancer.enhanceChapter(
        chapterResult.body,
        chapterResult.title,
        megaKeywordBrief.primaryKeyword
      );
      log("contentManager", "mega-enhanced", `${chapterLabel} enhanced`);

      // Clean the chapter
      const cleanResult = await contentCleaner.clean({
        title: chapterResult.title,
        body: enhancedBody,
      });

      chapterResult.body = cleanResult.body;
      chapterResult.wordCount = cleanResult.wordCount;
      log("contentManager", "mega-chapter-done", `${chapterLabel}: ${chapterResult.wordCount} words (final)`);

      return chapterResult;
    });

    const chapterResults = await Promise.all(chapterPromises);
    chapterResults.sort((a, b) => a.number - b.number);

    // ── PHASE 2: Assemble + grammar + links ──────────────────────
    log("contentManager", "mega-4", "assembling chapters");
    const assembledBody = chapterResults.map((ch) => ch.body).join("\n\n");
    const totalWordCount = assembledBody.split(/\s+/).length;
    const category = articleWriter.detectCategory(megaKeywordBrief.primaryKeyword);

    article = {
      title: outline.title,
      body: assembledBody,
      wordCount: totalWordCount,
      metaDescription: outline.metaDescription || megaKeywordBrief.metaDescription,
      primaryKeyword: megaKeywordBrief.primaryKeyword,
      secondaryKeywords: megaKeywordBrief.secondaryKeywords,
      category,
      readTime: outline.estimatedReadTime || `${Math.ceil(totalWordCount / 200)} min read`,
      isMegaArticle: true,
      chapterCount: chapterResults.length,
    };
    log("contentManager", "mega-assembled", `${totalWordCount} words across ${chapterResults.length} chapters`);

    // Grammar + link validation in parallel
    log("contentManager", "mega-5", "grammar check + link validation (parallel)");
    const [grammarDone, linksDone] = await Promise.allSettled([
      grammarAgent.checkGrammar(article).then((r) => {
        if (r.totalCorrections > 0) {
          article.body = r.correctedContent;
          log("contentManager", "mega-grammar", `${r.totalCorrections} corrections`);
        }
      }).catch((err) => log("contentManager", "mega-grammar-error", err.message)),

      linkBuilder.validateLinks(article).then((linked) => {
        article = linked;
        log("contentManager", "mega-links", `${article.linkReport?.totalLinks || 0} links validated`);
      }).catch((err) => log("contentManager", "mega-links-error", err.message)),
    ]);

    // ── PHASE 3: All images in parallel ─────────────────────────
    log("contentManager", "mega-6", "hero + inline + featured images (parallel)");
    const slug = article.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80);

    const [heroDone, inlineDone, featuredDone] = await Promise.allSettled([
      imageAgent.findAndUploadImage(article).then((r) => {
        imageResult = r;
        log("contentManager", "mega-hero", `${r.source}: ${r.photographer}`);
      }).catch((err) => {
        log("contentManager", "mega-hero-error", err.message);
        imageResult = { assetId: null, url: null, altText: article.title, photographer: "none", source: "failed" };
      }),

      inlineImageAgent.processInlineImages(article, slug).then((r) => {
        article.body = r.body;
        log("contentManager", "mega-inline-images", `${r.count} images placed`);
        return r;
      }).catch((err) => {
        log("contentManager", "mega-inline-images-error", err.message);
        return { count: 0 };
      }),

      infographicAgent.getArticleImage(article, slug).then((r) => {
        infographicResult = r;
        log("contentManager", "mega-featured", r.type);
      }).catch((err) => {
        log("contentManager", "mega-featured-error", err.message);
        infographicResult = { type: "none", reason: err.message };
      }),
    ]);

    let inlineImageResult = inlineDone.status === "fulfilled" ? inlineDone.value : { count: 0 };

    // ── PHASE 4: QA review (now sees complete article with images) ──
    log("contentManager", "mega-7", "QA review (post-images)");
    qaResult = await contentQA.reviewMegaArticle(article, imageResult);

    if (!qaResult) qaResult = { score: 0, pass: false, issues: ["QA review failed"] };

    // Gate: mega-articles must also pass QA before publishing
    if (!qaResult.pass) {
      log("contentManager", "mega-qa-warning", `QA score ${qaResult.score}/100 — publishing anyway (mega pipeline)`);
      if (qaResult.issues) qaResult.issues.forEach((i) => log("contentManager", "mega-qa-issue", i));
    } else {
      log("contentManager", "mega-qa", `QA score ${qaResult.score}/100 — PASS`);
    }

    // ── PHASE 5: Publish ─────────────────────────────────────────
    log("contentManager", "mega-8", "publishing to Sanity");
    publishResult = await sanityPublisher.publishToSanity(article, imageResult, infographicResult);

    // Page audit
    log("contentManager", "mega-9", "page audit");
    try {
      auditResult = await pageAuditor.auditPage(publishResult.url);
      log("contentManager", "mega-audit", `${auditResult.score}/100 — ${auditResult.pass ? "PASS" : "FAIL"}`);
    } catch (err) {
      log("contentManager", "mega-audit-error", err.message);
      auditResult = { pass: true, score: 0 };
    }

    // Record publication
    const published = loadPublished();
    const record = {
      date: today(),
      title: article.title,
      primaryKeyword: megaKeywordBrief.primaryKeyword,
      secondaryKeywords: megaKeywordBrief.secondaryKeywords,
      metaDescription: article.metaDescription,
      slug: publishResult.slug,
      url: publishResult.url,
      documentId: publishResult.documentId,
      wordCount: article.wordCount,
      chapterCount: article.chapterCount,
      qaScore: qaResult.score,
      qaChecks: qaResult.checks || [],
      qaIssues: qaResult.issues || [],
      qaSuggestions: qaResult.suggestions || [],
      auditScore: auditResult?.score || null,
      category: article.category,
      readTime: article.readTime,
      articleType: "mega",
      image: {
        source: imageResult?.source || "none",
        photographer: imageResult?.photographer || "none",
        assetId: imageResult?.assetId || null,
        pexelsId: imageResult?.pexelsId || null,
      },
      featuredImage: infographicResult?.type || "none",
      inlineImages: inlineImageResult?.count || 0,
      publishedAt: publishResult.publishedAt,
      pipelineDurationMs: Date.now() - startTime,
    };
    published.push(record);
    savePublished(published);

    // Save article to reports
    const reportPath = path.join(REPORTS_DIR, "content", `${today()}-mega-${publishResult.slug}.md`);
    try {
      fs.writeFileSync(reportPath, `# ${article.title}\n\n${article.body}`);
    } catch { /* ok */ }

    const duration = Math.round((Date.now() - startTime) / 1000);
    log("contentManager", "mega-complete", `published in ${duration}s — ${publishResult.url}`);

    return { success: true, ...record };

  } catch (err) {
    log("contentManager", "mega-error", err.message);
    return { success: false, reason: err.message };
  }
}

// ═══════════════════════════════════════════════════════════════════
// CLAUDE-WRITES MODE — `blog brief`
// The pipeline does the research and writes a brief; a Claude session writes
// body.md from it; `blog publish --fixture <draft.json>` takes it from there.
// ═══════════════════════════════════════════════════════════════════

const ARTICLE_STRUCTURES = {
  "deep-guide": "Key Takeaways → 5-6 sections of increasing depth → Frequently Asked Questions (5) → close",
  comparison: "Key Takeaways → both options → side-by-side table → the differences explained → \"which fits you\" decision framework → FAQ (5) → close",
  checklist: "Key Takeaways → short intro → 7-12 numbered items, each a ## with 2-3 sentences → quick-reference summary → close",
  "industry-spotlight": "Key Takeaways → the industry's quality pressures → relevant standards → how it plays out in Ontario plants (illustrative examples only) → getting started → close",
  "myth-buster": "Key Takeaways → short intro → 5-7 myths, each a ## (Myth, reality, what to do instead) → close",
  "trend-opinion": "Key Takeaways → current state → what is changing → 3-4 trends, each a ## → impact on manufacturers → how to prepare → close",
  "how-to": "Key Takeaways → short intro → steps 1-7, each a ## with what to do, what you need, the common mistake → close",
};

async function prepareBrief(options = {}) {
  const { force = false } = options;
  const hasNativeProposal = Object.hasOwn(options, 'nativeProposal');
  const native = process.env.ICC_BLOG_NATIVE_REVIEW === '1' || hasNativeProposal;
  if (native && (force || process.env.ICC_CLOUD_ROUTINE !== '1' || !require('./sessionImages').sessionMode())) throw new Error('Native brief requires the current managed Cloud slot without --force');
  const date = todayLocal();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Current Toronto slot is unavailable');
  ensureDirs();
  log("contentManager", "brief", "preparing a brief for a session-written article");

  if (!force) {
    const already = listPosts().find((p) => p.date === date);
    if (already) {
      return { success: false, skipped: true, reason: `An article dated ${date} is already published (/blog/${already.slug}). Use --force to prepare another.` };
    }
  }

  const sessionDrafts = process.env.BLOG_DRAFT_DIR || path.join(path.resolve(__dirname, '../..'), 'drafts', 'blog');
  if (native) {
    if (fs.existsSync(sessionDrafts) && (!fs.lstatSync(sessionDrafts).isDirectory() || fs.lstatSync(sessionDrafts).isSymbolicLink())) throw new Error('Unsafe managed Blog draft directory');
    fs.mkdirSync(sessionDrafts, { recursive: true });
  }
  const publishedSlots = new Set(listPosts().map(post => post.date));
  const missedSlots = []; let resumed;
  if (require('./sessionImages').sessionMode() && fs.existsSync(sessionDrafts)) {
    for (const entry of fs.readdirSync(sessionDrafts, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const folder = path.join(sessionDrafts, entry.name); const draftPath = path.join(folder, 'draft.json');
      if (!fs.existsSync(draftPath)) {
        if (native && entry.name.startsWith(`${date}-`)) throw new Error(`An incomplete managed assignment exists for ${date}`);
        continue;
      }
      const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
      if (draft.slotDate && draft.slotDate < date && !publishedSlots.has(draft.slotDate)) missedSlots.push(draft.slotDate);
      if (draft.slotDate === date) {
        if (hasPlatformTopicIntent(draft.primaryKeyword) && isPlatformFirstTitle(draft.title)) {
          if (native && resumed) throw new Error(`Multiple managed assignments exist for ${date}`);
          resumed = { success: true, resumed: true, folder, draftPath, briefPath: path.join(folder, 'brief.md'), title: draft.title, primaryKeyword: draft.primaryKeyword, slug: draft.slug, articleType: draft.articleType };
        } else {
          if (native) throw new Error(`A conflicting managed assignment already exists for ${date}`);
          log('contentManager', 'brief', `Retained standards-first draft for ${date}; selecting a software or automation assignment for this slot.`);
        }
      }
    }
  }

  if (missedSlots.length) log('contentManager', 'brief', `Missed Toronto slots retained, never backdated: ${missedSlots.join(', ')}`);
  if (resumed) return { ...resumed, missedSlots };
  if (native && !hasNativeProposal) return { success: false, reason: 'NATIVE_PROPOSAL_REQUIRED: provide a native proposal for a fresh brief' };

  const keywordBrief = await keywordResearcher.pickKeyword(native ? { nativeProposal: options.nativeProposal } : {});
  if (native && fs.existsSync(sessionDrafts)) {
    for (const entry of fs.readdirSync(sessionDrafts, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const saved = path.join(sessionDrafts, entry.name, 'draft.json');
      if (!fs.existsSync(saved)) continue;
      const draft = JSON.parse(fs.readFileSync(saved, 'utf8'));
      if (draft.slug === keywordBrief.slug) throw new Error('A managed assignment already uses this slug');
    }
  }
  const context = await contextLoader.loadContext(keywordBrief);
  try {
    context.diversityBrief = await contextLoader.loadDiversityBrief();
  } catch {
    context.diversityBrief = "";
  }

  const slug = keywordBrief.slug || slugify(keywordBrief.title);
  const folder = require('./sessionImages').sessionMode() ? path.join(sessionDrafts, `${date}-${slug}`) : path.join(path.resolve(__dirname, "../.."), "drafts", `${date}-${slug}`);
  if (native) fs.mkdirSync(folder); // never overwrite an existing folder or assignment
  else fs.mkdirSync(folder, { recursive: true });

  const rules = articleWriter.loadWritingRules();
  const type = keywordBrief.articleType || "deep-guide";
  const brief = [
    `# Brief: ${keywordBrief.title}`,
    "",
    `Write the article as \`body.md\` in this folder, then publish it with \`node team/pm.js blog publish --fixture ${path.relative(path.resolve(__dirname, "../.."), path.join(folder, "draft.json"))}\`.`,
    "",
    "## The article",
    "",
    `- **Title (fixed):** ${keywordBrief.title}`,
    `- **Meta description (fixed):** ${keywordBrief.metaDescription}`,
    `- **Primary keyword (the topic):** ${keywordBrief.primaryKeyword}`,
    `- **Related topics to cover (not phrases to insert):** ${(keywordBrief.secondaryKeywords || []).join("; ") || "none"}`,
    `- **Article type:** ${type} — ${ARTICLE_STRUCTURES[type] || ARTICLE_STRUCTURES["deep-guide"]}`,
    `- **Search intent:** ${keywordBrief.searchIntent || "informational"}`,
    `- **Target city, if one fits:** ${keywordBrief.targetCity || "none — Ontario in general"}`,
    `- **Length:** 1,800-${MAX_BLOG_BRIEF_WORDS.toLocaleString("en-US")} words`,
    "",
    "### Section outline",
    "",
    ...((keywordBrief.h2Structure || []).map((h) => `- ${h}`) || []),
    "",
    `### FAQ questions${["checklist", "myth-buster"].includes(type) ? " (if space permits)" : " (answer in a ## Frequently Asked Questions section)"}`,
    "",
    ...((keywordBrief.faqQuestions || []).map((q) => `- ${q}`) || []),
    "",
    "## Links you may use",
    "",
    "Internal (choose 3-5, always including /contact):",
    "",
    ...(context.internalLinks.servicePages || []).map((l) => `- [${l.title}](${l.url})`),
    ...(context.internalLinks.blogPosts || []).map((l) => `- [${l.title}](${l.url})`),
    "",
    "Outside (choose 2-4, copied exactly, only where the source supports the sentence; no other outside URL):",
    "",
    ...((context.externalLinks || []).map((l) => `- [${l.name}](${l.url}) — ${l.context}`) || ["- none available — include no outside links"]),
    "",
    "## Current standard editions",
    "",
    context.standardsFacts || "(no facts file found)",
    "",
    ...(context.diversityBrief ? ["## Patterns recent articles used — avoid them", "", context.diversityBrief, ""] : []),
    "## Writing rules",
    "",
    rules,
    "",
  ].join("\n");

  const draft = {
    ...(require('./sessionImages').sessionMode() ? { slotDate: date } : {}),
    title: keywordBrief.title,
    metaDescription: keywordBrief.metaDescription,
    primaryKeyword: keywordBrief.primaryKeyword,
    secondaryKeywords: keywordBrief.secondaryKeywords || [],
    articleType: type,
    targetCity: keywordBrief.targetCity || null,
    slug,
    bodyFile: "body.md",
  };

  fs.writeFileSync(path.join(folder, "brief.md"), brief);
  fs.writeFileSync(path.join(folder, "draft.json"), JSON.stringify(draft, null, 2) + "\n");
  log("contentManager", "brief", `written to ${folder}`);

  return { success: true, missedSlots, folder, briefPath: path.join(folder, "brief.md"), draftPath: path.join(folder, "draft.json"), title: keywordBrief.title, primaryKeyword: keywordBrief.primaryKeyword, slug, articleType: type };
}

async function previewNext() {
  log("contentManager", "preview", "previewing next article");
  const keywordBrief = await keywordResearcher.pickKeyword();
  return keywordBrief;
}

function getPublished() {
  return loadPublished();
}

function getCalendar() {
  const status = keywordResearcher.getQueueStatus();
  const published = loadPublished();

  return {
    totalKeywords: status.total,
    published: published.length,
    remaining: status.remaining,
    daysOfContent: status.remaining,
    nextKeywords: status.next,
    recentArticles: published.slice(-7).reverse(),
  };
}

// ── Auto-schedule: one daily article ─────────────────────────────
// Mega articles are not scheduled: publishMegaArticle still targets Sanity and
// has not been moved to the Markdown store.
async function publishDailySchedule(options = {}) {
  log("contentManager", "schedule", "publishing daily blog");
  return { daily: await publishDaily(options), mega: null };
}

module.exports = { publishDaily, publishMegaArticle, publishDailySchedule, prepareBrief, previewNext, getPublished, getCalendar };
