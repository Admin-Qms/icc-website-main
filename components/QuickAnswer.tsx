import { Markdown } from "./Markdown";

/**
 * A short, stand-alone answer to the main question a page covers. Placed right under
 * the page header so Google and AI assistants can quote it without the rest of the page.
 */
export function QuickAnswer({ question, answer }: { question: string; answer: string }) {
  return (
    <section className="bg-white pt-12 lg:pt-16" aria-labelledby="quick-answer">
      <div className="container-page max-w-3xl">
        <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-6 sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">Quick answer</p>
          <h2 id="quick-answer" className="mt-2 font-heading text-lg font-bold text-navy-900">
            {question}
          </h2>
          <div className="mt-3 text-[17px] leading-relaxed text-slate-700 [&_p]:m-0">
            <Markdown>{answer}</Markdown>
          </div>
        </div>
      </div>
    </section>
  );
}
