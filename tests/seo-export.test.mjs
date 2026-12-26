// Reads a local Next.js static export. Never requests a page over the network.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { analyticsEnabled, GA_MEASUREMENT_ID } from "../lib/analytics.ts";
import { SITE } from "../lib/site.ts";
import { entries } from "../scripts/indexnow.mjs";

const root = resolve(process.env.SEO_EXPORT_DIR || "out");
const read = (file) => readFileSync(resolve(root, file), "utf8");
const sitemap = entries(read("sitemap.xml"));

test("exported analytics initializes only on ICC hosts and measures the existing lead links", () => {
  // Decode the exported Next.js payload so escaping mistakes in inline JavaScript
  // are caught. No browser, network access or Google Analytics calls are needed.
  const chunks = [...read("index.html").matchAll(/<script>self\.__next_f\.push\((.+?)\)<\/script>/gs)];
  const payload = chunks.map(([, json]) => JSON.parse(json)).filter(([type]) => type === 1)
    .map(([, text]) => text).join("");
  const init = payload.match(/"id":"ga4-init"[^}]*?"children":("(?:[^"\\]|\\.)*")/);
  if (!analyticsEnabled) return assert.equal(init, null);
  assert.ok(init, "Missing GA4 initializer");
  // React Flight emits long strings as $<id> references to a length-prefixed
  // text row. Resolve the actual initializer, including any split UTF-8 chunks.
  let code = JSON.parse(init[1]);
  const ref = /^\$([0-9a-f]+)$/.exec(code);
  if (ref) {
    const row = new RegExp(`(?:^|\\n)${ref[1]}:T([0-9a-f]+),`).exec(payload);
    assert.ok(row, "Missing GA4 initializer text row");
    const size = Number.parseInt(row[1], 16);
    const bytes = Buffer.from(payload.slice(row.index + row[0].length));
    assert.ok(bytes.length >= size, "Truncated GA4 initializer");
    code = bytes.subarray(0, size).toString("utf8");
  }
  assert.match(code, /window\.dataLayer/);
  for (const hostname of [SITE.domain, "www." + SITE.domain, "localhost", "preview.vercel.app"]) {
    let click;
    class Link {
      constructor(href) { this.href = href; this.textContent = "a@example.org"; }
      closest() { return this; }
      getAttribute(key) { return key === "href" ? this.href : key === "data-icc-cta" ? this.placement : null; }
    }
    const context = {
      location: { hostname, pathname: "/" },
      document: { addEventListener(event, callback) { if (event === "click") click = callback; } },
      Element: Link,
    };
    context.window = context;
    runInNewContext(code, context, { timeout: 1000 });
    const events = Array.from(context.dataLayer);
    if (hostname !== SITE.domain && hostname !== "www." + SITE.domain) {
      assert.equal(click, undefined);
      assert.ok(!events.some(([type]) => type === "config"));
      continue;
    }
    assert.ok(events.some(([type, id]) => type === "config" && id === GA_MEASUREMENT_ID));
    for (const href of ["tel:123", "mailto:a@example.org", "/contact", "/contact/", "/contact/?a", "/contact#top", "/contact-us", "/"]) {
      click({ target: new Link(href) });
    }
    const leads = Array.from(context.dataLayer).filter(([type]) => type === "event");
    assert.deepEqual(leads.map(([, name]) => name),
      ["phone_click", "email_click", ...Array(4).fill("contact_cta_click")]);
    for (const [, , params] of leads) {
      assert.deepEqual({ ...params }, { page_path: "/" }, "Exclude link labels and targets from lead events");
    }
    for (const placement of ["hero", "walkthrough", "standard_sidebar", "team", "a@example.org"]) {
      const link = new Link("/contact/");
      link.placement = placement;
      const count = context.dataLayer.length;
      click({ target: link });
      assert.equal(context.dataLayer.length, count + 1);
      const [, event, params] = context.dataLayer.at(-1);
      assert.equal(event, "contact_cta_click");
      assert.deepEqual({ ...params }, placement === "a@example.org"
        ? { page_path: "/" }
        : { page_path: "/", cta_placement: placement });
    }
  }
});

// Next exports quoted HTML attributes. Read the actual HTML tags, never the
// escaped copies of metadata inside React's hydration scripts.
function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
}

test("robots advertises the canonical sitemap and keeps public pages crawlable", () => {
  const robots = read("robots.txt");
  assert.ok(robots.includes(`Sitemap: ${SITE.url}/sitemap.xml`));
  assert.match(robots, /^User-Agent:\s*\*\s*$/im);
  for (const [, path] of robots.matchAll(/^Disallow:[ \t]*(\S+)/gim)) {
    assert.ok(![...sitemap.keys()].some((url) => new URL(url).pathname.startsWith(path)), path);
  }
});

test("the initial navigation links to the platform and resources without opening a menu", () => {
  const nav = read("index.html").match(/<nav\b[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(nav, "Missing main navigation");
  const links = [...nav.matchAll(/<a\b[^>]*>/g)].map(([tag]) => attributes(tag).href);
  for (const route of ["/platform/", "/solutions/", "/guides/", "/blog/"]) {
    assert.ok(links.includes(route), route);
  }
});

test("retired modules redirect permanently to the existing canonical destinations", () => {
  const { redirects } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  for (const slug of ["inspection", "inventory", "production"]) {
    const source = "/solutions/" + slug + "/";
    const rule = redirects.find((r) => r.source === source);
    assert.equal(rule?.statusCode, 301, source);
    const destination = SITE.url + rule.destination;
    assert.ok(sitemap.has(destination), destination);
    const tags = read(source.slice(1) + "index.html").matchAll(/<link\b[^>]*>/g);
    const canonical = [...tags].map(([tag]) => attributes(tag)).find((link) => link.rel === "canonical");
    assert.equal(canonical?.href, destination, source);
  }
});

test("all sitemap pages have matching metadata and valid structured data", () => {
  const titles = new Set();
  const linked = new Set();
  for (const [url, lastModified] of sitemap) {
    const path = new URL(url).pathname;
    const html = read(path.slice(1) + "index.html");
    for (const [, href] of html.matchAll(/<a\b[^>]*?\bhref="([^"]+)"/g)) {
      const target = new URL(href, url);
      if (target.origin !== SITE.url) continue;
      const route = target.pathname;
      const canonical = SITE.url + (route.endsWith("/") ? route : route + "/");
      if (sitemap.has(canonical)) {
        if (canonical !== url) linked.add(canonical);
      } else {
        // A local download or redirect stub can legitimately be outside the sitemap.
        const file = resolve(root, route.slice(1));
        assert.ok(existsSync(file), `Missing internal link on ${path}: ${href}`);
      }
    }
    const head = html.split("</head>")[0];
    const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title && !titles.has(title), `Missing or duplicate title on ${path}`);
    titles.add(title);
    const links = [...head.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributes(tag));
    assert.deepEqual(links.filter((l) => l.rel === "canonical").map((l) => l.href), [url], path);
    const meta = {};
    for (const [tag] of head.matchAll(/<meta\b[^>]*>/g)) {
      const { name, property, content } = attributes(tag);
      if (name === "robots" || name === "googlebot") {
        assert.doesNotMatch(content, /\b(noindex|none|nosnippet)\b/i, path);
      }
      meta[name || property] = content;
    }
    assert.ok(meta.description && meta["og:title"] && meta["og:description"], path);
    assert.equal(meta["og:url"], url, path);
    const image = new URL(meta["og:image"]);
    assert.equal(image.origin, SITE.url, path);
    assert.ok(existsSync(resolve(root, image.pathname.slice(1))), `Missing social image on ${path}`);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, `Heading count on ${path}`);
    const nodes = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
      .flatMap(([, json]) => {
        const data = JSON.parse(json);
        assert.ok(data["@context"], path);
        return data["@graph"] || [data];
      });
    assert.ok(nodes.length && nodes.every((n) => n["@type"]), path);
    const find = (type) => nodes.find((n) => n["@type"] === type);
    if (path === "/") assert.equal(find("WebSite")?.url, url);
    const orgId = SITE.url + "/#organization";
    if (path === "/blog/") assert.equal(find("Blog")?.publisher?.["@id"], orgId);
    if (path === "/about/anthony-mannella/") {
      assert.equal(find("ProfilePage")?.mainEntity?.worksFor?.["@id"], orgId);
    }
    if (/^\/industries\/.+/.test(path)) {
      const page = find("WebPage");
      assert.equal(page?.url, url);
      assert.equal(page.publisher?.["@id"], orgId);
      assert.equal(page.breadcrumb?.["@id"], url + "#breadcrumb");
      assert.equal(find("BreadcrumbList")?.["@id"], page.breadcrumb["@id"]);
    }
    if (/^\/answers\/.+/.test(path)) {
      const article = find("Article");
      assert.equal(article?.["@id"], url + "#article");
      assert.equal(article.mainEntityOfPage?.url, url);
      assert.match(article.mainEntityOfPage.lastReviewed, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(article.articleSection?.length > 0);
    }
    if (path === "/platform/" || /^\/software\/.+/.test(path)) {
      const app = path === "/platform/" ? find("SoftwareApplication") : find("WebPage")?.about;
      assert.equal(app?.["@id"], SITE.url + "/platform/#software", path);
      assert.equal(app?.name, "Compliance management software", path);
      assert.equal(app.publisher, undefined, path);
      assert.equal(app.provider, undefined, path);
    }
    if (/^\/solutions\/.+/.test(path)) {
      const module = find("Service");
      assert.ok(module, path);
      assert.equal(module.provider, undefined, path);
    }
    if (/^\/(services|solutions|industries|guides|answers|software|blog)\/.+/.test(path)) {
      assert.equal(find("BreadcrumbList")?.itemListElement.at(-1)?.item, url, path);
    }
    if (/^\/guides\/.+/.test(path)) {
      const article = find("Article");
      assert.equal(article.datePublished, meta["article:published_time"], path);
      assert.equal(article.dateModified, meta["article:modified_time"], path);
      assert.equal(Date.parse(article.dateModified), lastModified, path);
      assert.ok(lastModified >= Date.parse(article.datePublished), path);
      const questions = find("FAQPage")?.mainEntity || [];
      // GuideContents also has a summary element, outside the guide article.
      const body = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1];
      assert.ok(body, path);
      const visible = [...body.matchAll(/<summary\b[^>]*><span>([^<]+)<\/span>/g)]
        .map(([, text]) => text.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
      assert.deepEqual(questions.map((q) => q.name), visible, path);
      assert.ok(questions.every((q) => q.name && q.acceptedAnswer?.text), path);
    }
  }
  assert.deepEqual([...sitemap.keys()].filter((url) => !linked.has(url)), [], "Pages without an incoming link");
});
