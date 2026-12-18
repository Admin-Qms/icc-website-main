import type { Metadata } from "next";
import { OG_IMAGE, SITE } from "./site.ts";

type PageFields = {
  title: NonNullable<Metadata["title"]>;
  description: string;
  alternates: { canonical: string };
};

// Next replaces the whole Open Graph object when a child defines its own.
// Keep the existing image and brand while using the page's own metadata.
export function withPagePreviews(
  fields: PageFields,
  preview: Pick<PageFields, "title" | "description"> = fields,
): Metadata {
  const { title, description } = preview;
  return {
    ...fields,
    openGraph: {
      type: "website",
      locale: "en_CA",
      siteName: SITE.name,
      url: fields.alternates.canonical,
      title,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}
