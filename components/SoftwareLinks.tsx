import Link from "next/link";
import { ArrowRight } from "./Icons";
import { SOFTWARE_PAGES } from "@/lib/software-pages";

/** Cards linking the /software/ landing pages. */
export function SoftwareLinks({ exclude }: { exclude?: string }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {SOFTWARE_PAGES.filter((p) => p.slug !== exclude).map((p) => (
        <li key={p.slug}>
          <Link href={`/software/${p.slug}/`} className="card card-hover group flex h-full flex-col p-6">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-700">{p.eyebrow}</span>
            <span className="mt-2 font-heading text-lg font-bold text-navy-900">{p.h1}</span>
            <span className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{p.metaDescription}</span>
            <span className="link-arrow mt-4">Read more <ArrowRight className="h-4 w-4" /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
