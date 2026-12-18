import type { Metadata } from 'next';
import type { GuideManifest, GuidePage } from './guide-contract.cjs';
import { faqPlainText, splitFaq } from './blog';
import { guideDates } from './guide-dates';
import { articleAuthor, organization } from './schema-entities';
import { SITE } from './site';
import { pageTitle } from './seo';
import { seoOverride } from './seo-overrides';

export function guidePageMetadata(manifest: GuideManifest, page: GuidePage, route: string): Metadata {
  const images = page.image ? [{ url: page.image.src, width: page.image.width, height: page.image.height, alt: page.image.alt }] : [];
  const seo = seoOverride(route);
  const { published, modified } = guideDates(manifest, page);
  return { title: pageTitle(seo?.title ?? page.title), description: seo?.description ?? page.description, keywords: page.keywords,
    ...(process.env.GUIDE_PREVIEW_JOB ? { robots: { index: false, follow: false } } : {}),
    alternates: { canonical: route },
    openGraph: { type: 'article', siteName: SITE.name, locale: 'en_CA', url: route, title: page.title, description: page.description, publishedTime: published, modifiedTime: modified, authors: [page.author], images },
    twitter: { card: 'summary_large_image', title: page.title, description: page.description, images } };
}
export function guidePageSchema(manifest: GuideManifest, page: GuidePage, route: string) {
  const root = `${SITE.url}/guides/${manifest.slug}/`;
  const { published, modified } = guideDates(manifest, page);
  // Match GuideBody's accordion, excluding its introduction and closing invitation.
  const questions = splitFaq(page.body).items
    .map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: faqPlainText(answer) },
    }))
    .filter(item => item.name && item.acceptedAnswer.text);
  return { '@context': 'https://schema.org', '@graph': [
    {
      '@type': 'Article', headline: page.title, description: page.description,
      url: `${SITE.url}${route}`, mainEntityOfPage: `${SITE.url}${route}`,
      datePublished: published, dateModified: modified, wordCount: page.wordCount, inLanguage: 'en-CA',
      ...(page.image ? { image: `${SITE.url}${page.image.src}` } : {}),
      author: articleAuthor(page.author), publisher: organization,
      isPartOf: { '@type': 'CreativeWork', name: manifest.title, url: root },
    },
    ...(questions.length ? [{ '@type': 'FAQPage', mainEntity: questions }] : []),
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Software guides', item: `${SITE.url}/guides/` },
      { '@type': 'ListItem', position: 2, name: manifest.title, item: root },
      ...(page.slug === manifest.slug ? [] : [{ '@type': 'ListItem', position: 3, name: page.title, item: `${SITE.url}${route}` }])
    ] }
  ] };
}
