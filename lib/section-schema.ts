import { SITE } from "./site.ts";

const sections = {
  services: "Standards & certification",
  solutions: "Software modules",
  industries: "Industries",
};

// The three catalogue pages link directly to their detail pages.
export function sectionSchema(section: keyof typeof sections, slug: string, name: string) {
  const parent = `${SITE.url}/${section}/`;
  const url = `${parent}${slug}/`;
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: sections[section], item: parent },
      { "@type": "ListItem", position: 2, name, item: url },
    ],
  };
  return { url, breadcrumbs };
}
