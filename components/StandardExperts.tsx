import Image from "next/image";
import Link from "next/link";
import { expertsFor, personPath } from "@/lib/people";

/**
 * Names the people behind a standard page, with credentials exactly as their bios state
 * them. Named, checkable experts are what search engines and AI assistants look for
 * before citing a page. Renders nothing when no one is listed for the standard.
 */
export function StandardExperts({ code }: { code: string }) {
  const experts = expertsFor(code);
  if (experts.length === 0) return null;
  return (
    <section className="bg-white pt-10" aria-label={`${code} experts`}>
      <div className="container-page max-w-3xl space-y-4">
        {experts.map((p) => {
          const credential = p.credentials?.find((c) => c.includes(code)) ?? p.credentials?.[0];
          return (
            <div key={p.slug} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <Image src={p.photo} alt={p.photoAlt} width={64} height={64} className="h-16 w-16 shrink-0 rounded-full object-cover" />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Your {code} expert</p>
                <p className="mt-0.5 font-heading font-bold text-navy-900">
                  <Link href={personPath(p)} className="hover:text-teal-700 hover:underline">{p.name}</Link>, {p.jobTitle}
                </p>
                {credential && <p className="mt-0.5 text-sm text-slate-600">{credential}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
