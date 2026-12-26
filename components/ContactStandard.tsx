"use client";

import { useEffect } from "react";

// A one-use handoff between Next pages in the same tab. Shared links, reloads
// and direct visits keep the empty default. Nothing goes in storage or the URL.
let pending: { code: string; expires: number } | undefined;

export function ContactStandard({ code }: { code: string }) {
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    function remember(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || (link.target && link.target !== "_self")) return;
      pending = link.origin === location.origin && /^\/contact\/?$/.test(link.pathname)
        ? { code, expires: Date.now() + 30_000 }
        : undefined;
    }
    main.addEventListener("click", remember, true);
    return () => {
      main.removeEventListener("click", remember, true);
      if (!/^\/contact\/?$/.test(location.pathname)) pending = undefined;
    };
  }, [code]);
  return null;
}

export function takeContactStandard() {
  const intent = pending;
  pending = undefined;
  return intent && Date.now() < intent.expires ? intent.code : undefined;
}
