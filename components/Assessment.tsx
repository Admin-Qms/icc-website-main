"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, ShieldCheck } from "./Icons";
import { LeadCapture } from "./LeadCapture";
import { trackEvent } from "@/lib/analytics";

// Each question names the area it covers and the module page that handles it.
const AREAS = [
  { question: "Do you have documented processes for your core operations?", area: "Process documentation", fix: "Map each core process with owners, inputs and outputs.", href: "/solutions/processes/" },
  { question: "Is there a controlled system for document and record versions?", area: "Document control", fix: "Put approvals, versions and point-of-use access under control.", href: "/solutions/document-control/" },
  { question: "Do you run internal audits on a defined schedule?", area: "Internal audits", fix: "Set an audit programme that covers every process over the cycle.", href: "/solutions/audits-management-review/" },
  { question: "Are corrective actions tracked to root cause and closed out?", area: "Corrective action", fix: "Give every finding an owner, a root cause and an effectiveness check.", href: "/solutions/nonconformance-capa/" },
  { question: "Does leadership review quality objectives and performance regularly?", area: "Management review", fix: "Hold minuted reviews with the inputs the standard lists and tracked decisions.", href: "/solutions/audits-management-review/" },
  { question: "Do you assess risks and opportunities across key processes?", area: "Risks and opportunities", fix: "Record risks per process and link the actions that address them.", href: "/solutions/standards/" },
  { question: "Are staff trained and competency records kept up to date?", area: "Training and competence", fix: "Keep a competency matrix with renewal dates and evidence.", href: "/solutions/training-competence/" },
  { question: "Do you monitor suppliers against defined quality requirements?", area: "Supplier quality", fix: "Approve suppliers against criteria and track performance and SCARs.", href: "/solutions/supplier-quality/" },
];
const QUESTIONS = AREAS.map((a) => a.question);

const OPTIONS = [
  { label: "Yes, fully", score: 2 },
  { label: "Partially", score: 1 },
  { label: "Not yet", score: 0 },
];

const easeOut = [0.22, 1, 0.36, 1] as const;

export function Assessment() {
  const [step, setStep] = useState(0); // 0..QUESTIONS.length-1, then results
  const [answers, setAnswers] = useState<number[]>([]);
  const finished = step >= QUESTIONS.length;
  const [breakdown, setBreakdown] = useState(false);

  const result = useMemo(() => {
    const max = QUESTIONS.length * 2;
    const total = answers.reduce((a, b) => a + b, 0);
    const pct = Math.round((total / max) * 100);
    let band = "Early stage";
    let note =
      "There is groundwork to do. Start with the areas marked \"Not yet\": they are where an auditor raises major findings.";
    if (pct >= 75) {
      band = "Audit-ready track";
      note =
        "Strong foundations. Closing the few partial areas and running a full internal audit could get you certification-ready quickly.";
    } else if (pct >= 45) {
      band = "In progress";
      note =
        "A real system is forming. Targeted work on the weaker areas will close the distance to certification.";
    }
    return { pct, band, note };
  }, [answers]);

  function answer(score: number) {
    setAnswers((prev) => {
      const next = [...prev];
      next[step] = score;
      return next;
    });
    if (step === QUESTIONS.length - 1) trackEvent("assessment_complete");
    setStep((s) => s + 1);
  }

  function restart() {
    setAnswers([]);
    setStep(0);
    setBreakdown(false);
  }

  const LABEL = ["Not yet", "Partially", "Yes, fully"];
  const summary = () =>
    [`Readiness score: ${result.pct}% (${result.band})`, "", ...AREAS.map((a, i) => `${a.area}: ${LABEL[answers[i]] ?? "No answer"}`)].join("\n");
  // Weakest areas first.
  const ranked = AREAS.map((a, i) => ({ ...a, score: answers[i] ?? 0 })).sort((x, y) => x.score - y.score);

  const progress = Math.round((Math.min(step, QUESTIONS.length) / QUESTIONS.length) * 100);

  return (
    <div className="mx-auto max-w-2xl">
      {/* progress */}
      {!finished && (
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-600">
              Question {step + 1} of {QUESTIONS.length}
            </span>
            <span className="font-semibold text-teal-700">{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-600"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: easeOut }}
            />
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_20px_60px_-40px_rgba(22,43,77,0.5)] lg:p-10">
        <AnimatePresence mode="wait">
          {!finished ? (
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.35, ease: easeOut }}
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <h2 className="mt-5 font-heading text-2xl font-bold leading-snug text-navy-900">
                {QUESTIONS[step]}
              </h2>
              <div className="mt-7 space-y-3">
                {OPTIONS.map((o) => (
                  <button
                    key={o.label}
                    onClick={() => answer(o.score)}
                    className="group flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 text-left text-sm font-medium text-navy-900 transition-all duration-300 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-50/60 hover:shadow-sm"
                  >
                    {o.label}
                    <ArrowRight className="h-4 w-4 text-slate-500 transition-all group-hover:translate-x-1 group-hover:text-teal-700" />
                  </button>
                ))}
              </div>
              {step > 0 && (
                <button
                  onClick={() => setStep((s) => s - 1)}
                  className="mt-6 text-sm font-medium text-slate-500 hover:text-navy-900"
                >
                  ← Back
                </button>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: easeOut }}
              className="text-center"
            >
              <ResultRing value={result.pct} />
              <span className="mt-5 inline-block rounded-full bg-teal-50 px-4 py-1.5 text-sm font-semibold text-teal-700 ring-1 ring-teal-100">
                {result.band}
              </span>
              <h2 className="mt-4 font-heading text-2xl font-bold text-navy-900">
                Your readiness snapshot
              </h2>
              <p className="mx-auto mt-3 max-w-md text-slate-600">{result.note}</p>
              {breakdown ? (
                <ol className="mx-auto mt-8 max-w-lg space-y-3 text-left">
                  {ranked.map((a) => (
                    <li key={a.area} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-navy-900">{a.area}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.score === 2 ? "bg-teal-50 text-teal-700" : a.score === 1 ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700"}`}>
                          {LABEL[a.score]}
                        </span>
                      </div>
                      {a.score < 2 && (
                        <p className="mt-1.5 text-sm text-slate-600">
                          {a.fix}{" "}
                          <Link href={a.href} className="font-semibold text-teal-700 underline">See how the platform does it</Link>
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="mx-auto mt-8 max-w-xl rounded-xl border border-teal-200 bg-teal-50/60 p-5 text-left">
                  <h3 className="font-heading text-lg font-bold text-navy-900">See which areas to fix first</h3>
                  <p className="mt-1 mb-4 text-sm text-slate-600">
                    Get your area-by-area breakdown, weakest first, with what an auditor expects in each.
                  </p>
                  <LeadCapture
                    request="assessment"
                    source="assessment_breakdown"
                    message={summary}
                    submitLabel="Show my breakdown"
                    onDone={() => setBreakdown(true)}
                  />
                </div>
              )}
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/contact" className="btn-primary">
                  Get a walkthrough <ArrowRight className="h-4 w-4" />
                </Link>
                <button onClick={restart} className="btn-ghost">
                  Retake assessment
                </button>
              </div>
              <p className="mt-6 text-xs text-slate-500">
                This is an indicative snapshot. The Standards workspace in the platform tracks coverage of your
                standard clause by clause.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function ResultRing({ value }: { value: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto grid h-36 w-36 place-items-center">
      <svg className="h-36 w-36 -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
        <motion.circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="#0891B2"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * value) / 100 }}
          transition={{ duration: 1.3, ease: easeOut }}
        />
      </svg>
      <div className="absolute text-center">
        <span className="font-heading text-3xl font-bold text-navy-900">{value}%</span>
        <span className="block text-[11px] font-medium text-slate-500">ready</span>
      </div>
    </div>
  );
}
