"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "./Icons";
import { LeadCapture } from "./LeadCapture";

const UNLOCKED_KEY = "icc-checklists-unlocked";

/**
 * Offers the printable version of a checklist post for a work email. Once a visitor
 * has sent their details, every checklist opens without asking again on this browser.
 */
export function ChecklistOffer({ slug, title, itemCount }: { slug: string; title: string; itemCount: number }) {
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => {
    try {
      setUnlocked(localStorage.getItem(UNLOCKED_KEY) === "1");
    } catch {
      // Storage can be blocked; the form still works.
    }
  }, []);

  function unlock() {
    try {
      localStorage.setItem(UNLOCKED_KEY, "1");
    } catch {}
    setUnlocked(true);
  }

  const href = `/checklists/${slug}/`;
  return (
    <aside aria-labelledby="checklist-offer-heading" className="mt-8 rounded-xl border border-teal-200 bg-teal-50/60 p-5 sm:p-6">
      <h2 id="checklist-offer-heading" className="font-heading text-lg font-bold text-navy-900">
        Get the printable checklist
      </h2>
      {unlocked ? (
        <div className="mt-3 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <span className="inline-flex items-center gap-2 text-sm text-teal-800">
            <Check className="h-4 w-4" /> {itemCount} items with tick boxes and space for evidence notes.
          </span>
          <Link href={href} className="btn-primary" target="_blank">
            Open the checklist <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {itemCount} items with tick boxes and space for evidence notes, ready to print or save as a PDF for your next audit.
          </p>
          <div className="mt-4">
            <LeadCapture
              request="download"
              source="checklist_download"
              message={`Checklist requested: ${title} (/blog/${slug}/)`}
              submitLabel="Get the checklist"
              note="Free. The team may follow up once about the platform. No newsletter, and your details are never shared."
              onDone={() => {
                unlock();
                window.open(href, "_blank", "noopener");
              }}
            />
          </div>
        </>
      )}
    </aside>
  );
}
