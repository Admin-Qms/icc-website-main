"use client";

import { trackEvent } from "@/lib/analytics";

export function PrintButton({ slug }: { slug: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        trackEvent("checklist_print", { checklist: slug });
        window.print();
      }}
      className="btn-primary"
    >
      Print or save as PDF
    </button>
  );
}
