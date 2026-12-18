import { SITE } from "./site";

// Reuse the same entity IDs when a page describes the publisher or its software.
export const organization = {
  "@type": "Organization",
  "@id": `${SITE.url}/#organization`,
  name: SITE.legalName,
  url: SITE.url,
};

export const softwareApplication = {
  "@type": "SoftwareApplication",
  "@id": `${SITE.url}/platform/#software`,
  name: "Compliance management software",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: `${SITE.url}/platform/`,
  publisher: organization,
};

// An editorial byline is distinct from either the publisher or a named expert.
export function articleAuthor(name: string) {
  return {
    "@type": "Organization",
    name,
    ...(name === `${SITE.name} Editorial Team` ? {
      "@id": `${SITE.url}/#editorial-team`,
      parentOrganization: { "@id": organization["@id"] },
    } : {}),
  };
}
