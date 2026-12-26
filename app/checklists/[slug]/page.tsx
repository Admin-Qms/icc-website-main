import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CHECKLIST_SLUGS, getChecklist } from "@/lib/checklists";
import { SITE } from "@/lib/site";
import { PrintButton } from "@/components/PrintButton";

// Printable checklists offered on blog posts in exchange for a work email. They are
// built from the posts themselves and kept out of search results.
export function generateStaticParams() {
  return CHECKLIST_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params: pendingParams }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await pendingParams;
  const list = getChecklist(params.slug);
  if (!list) return {};
  return {
    title: { absolute: `Printable checklist: ${list.title}` },
    robots: { index: false, follow: false },
    alternates: { canonical: `/checklists/${list.slug}` },
  };
}

export default async function ChecklistPage({ params: pendingParams }: { params: Promise<{ slug: string }> }) {
  const params = await pendingParams;
  const list = getChecklist(params.slug);
  if (!list) notFound();

  return (
    <section className="bg-white py-10 print:py-0">
      <style>{`@media print { body > *:not(main) { display: none !important; } @page { margin: 16mm; } }`}</style>
      <div className="container-page max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link href={`/blog/${list.slug}/`} className="link-arrow">Back to the article</Link>
          <PrintButton slug={list.slug} />
        </div>

        <header className="mt-8 border-b-2 border-navy-900 pb-5 print:mt-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">{list.standard} · Printable checklist</p>
          <h1 className="mt-2 font-heading text-2xl font-bold leading-snug text-navy-900 sm:text-3xl">{list.title}</h1>
          <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            {["Site / area", "Checked by", "Date"].map((label) => (
              <div key={label}>
                <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                <dd className="mt-4 border-b border-slate-400" aria-hidden />
              </div>
            ))}
          </dl>
        </header>

        <ol className="mt-6 space-y-5">
          {list.items.map((item, index) => (
            <li key={item.heading} className="break-inside-avoid rounded-xl border border-slate-200 p-4">
              <h2 className="flex items-start gap-3 font-heading text-base font-bold text-navy-900">
                <span className="mt-0.5 inline-block h-4 w-4 shrink-0 rounded border-2 border-navy-900" aria-hidden />
                {index + 1}. {item.heading}
              </h2>
              {item.checks.length > 0 && (
                <ul className="mt-3 space-y-2 pl-7 text-sm leading-6 text-slate-700">
                  {item.checks.map((check) => (
                    <li key={check} className="flex gap-2.5">
                      <span className="mt-1.5 inline-block h-3 w-3 shrink-0 rounded-sm border border-slate-500" aria-hidden />
                      {check}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 pl-7 text-xs font-semibold text-slate-500">Evidence seen / notes</p>
              <div className="ml-7 mt-5 border-b border-slate-300" aria-hidden />
            </li>
          ))}
        </ol>

        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">
          From {SITE.url}/blog/{list.slug}/. This checklist is a working aid, not a substitute for the standard. The
          platform runs these checks as scheduled audits, with findings, corrective actions and evidence on one record.
        </footer>
      </div>
    </section>
  );
}
