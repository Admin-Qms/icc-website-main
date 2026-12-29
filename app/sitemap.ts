import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";
import { STANDARDS, INDUSTRIES, MODULES, SITE } from "@/lib/site";
import { getAllPosts } from "@/lib/blog";
import { getAllGuides } from "@/lib/guides";
import { guideDates } from "@/lib/guide-dates";
import { getServiceCopy, getIndustryCopy } from "@/lib/page-copy";
import { SOFTWARE_PAGES } from "@/lib/software-pages";
import { ANSWER_PAGES } from "@/lib/answer-pages";

export const dynamic = "force-static";

// Fixed pages are found by scanning app/ for page.tsx at build time, so a new page
// is listed without editing this file. Dynamic segments ([slug]) are listed below
// from their data; "moved" pages that render a RedirectStub are left out; /blog and
// /guides are added with their posts and guides.
const PRIORITY: Record<string, number> = {
  "": 1.0,
  "/custom-solutions": 0.95,
  "/solutions": 0.95,
  "/roi": 0.9,
  "/services": 0.9,
  "/industries": 0.9,
  "/platform": 0.9,
  "/software": 0.9,
  "/answers": 0.8,
  "/process": 0.8,
  "/assessment": 0.8,
  "/about": 0.7,
  "/contact": 0.7,
  "/privacy": 0.2,
  "/terms": 0.2,
};
const LISTED_ELSEWHERE = new Set(["/blog", "/guides"]);

function findStaticPages(
  dir = path.join(process.cwd(), "app"),
  route = "",
): string[] {
  const found: string[] = [];
  const page = path.join(dir, "page.tsx");
  if (existsSync(page) && !readFileSync(page, "utf8").includes("RedirectStub"))
    found.push(route);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || /^[[(_.]/.test(entry.name)) continue;
    found.push(
      ...findStaticPages(path.join(dir, entry.name), `${route}/${entry.name}`),
    );
  }
  return found;
}

function lastmod(date: string | undefined) {
  return date ? { lastModified: new Date(`${date}T12:00:00Z`) } : {};
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url;
  const day = (d: string) => new Date(`${d}T12:00:00Z`);
  // Include significant structured data changes without resetting dates on each build.
  const answerSchemaDate = "2026-12-26";
  const hubDate = ANSWER_PAGES.reduce(
    (latest, page) => page.updated > latest ? page.updated : latest,
    "2026-12-29",
  );

  const staticRoutes = findStaticPages()
    .filter((p) => !LISTED_ELSEWHERE.has(p))
    .filter((p) => !p.startsWith("/book-demo"))
    .map((p) => ({ path: p, priority: PRIORITY[p] ?? 0.7 }))
    .sort((x, y) => y.priority - x.priority || x.path.localeCompare(y.path))
    .map((r) => ({
      url: `${base}${r.path}/`,
      ...(r.path === "/answers" ? { lastModified: new Date(hubDate) } : {}),
      changeFrequency: "monthly" as const,
      priority: r.priority,
    }));

  const moduleRoutes = MODULES.map((m) => ({
    url: `${base}/solutions/${m.slug}/`,
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const softwareRoutes = SOFTWARE_PAGES.map((p) => ({
    url: `${base}/software/${p.slug}/`,
    changeFrequency: "monthly" as const,
    priority: 0.9,
  }));

  const answerRoutes = ANSWER_PAGES.map((p) => ({
    url: `${base}/answers/${p.slug}/`,
    lastModified: day(p.updated > answerSchemaDate ? p.updated : answerSchemaDate),
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const serviceRoutes = STANDARDS.map((s) => ({
    url: `${base}/services/${s.slug}/`,
    ...lastmod(getServiceCopy(s.slug)?.updated),
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const industryRoutes = INDUSTRIES.map((i) => ({
    url: `${base}/industries/${i.slug}/`,
    ...lastmod(getIndustryCopy(i.slug)?.updated),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const posts = getAllPosts();

  const blogRoutes = [
    {
      url: `${base}/blog/`,
      ...(posts.length ? { lastModified: day(posts[0].date) } : {}),
      changeFrequency: "daily" as const,
      priority: 0.8,
    },
    ...posts.map((p) => ({
      url: `${base}/blog/${p.slug}/`,
      lastModified: day(p.updated ?? p.date),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];

  const guides = getAllGuides();
  const latestGuideChange = guides
    .map((g) => guideDates(g.manifest, g.introduction).modified)
    .sort()
    .pop();
  const guideRoutes = [
    {
      url: `${base}/guides/`,
      ...(latestGuideChange ? { lastModified: latestGuideChange } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    },
    ...guides.flatMap((g) => [
      {
        url: `${base}/guides/${g.manifest.slug}/`,
        lastModified: guideDates(g.manifest, g.introduction).modified,
        changeFrequency: "monthly" as const,
        priority: 0.8,
      },
      ...g.chapters.map((c) => ({
        url: `${base}/guides/${g.manifest.slug}/${c.slug}/`,
        lastModified: guideDates(g.manifest, c).modified,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
    ]),
  ];
  return [
    ...staticRoutes,
    ...moduleRoutes,
    ...softwareRoutes,
    ...answerRoutes,
    ...serviceRoutes,
    ...industryRoutes,
    ...blogRoutes,
    ...guideRoutes,
  ];
}
