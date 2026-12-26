import Link from "next/link";
import { ArrowRight, Icon } from "./Icons";
import { SectionHeading } from "./ui";
import { Stagger, StaggerItem } from "./motion";
import { SOLUTION_TEAM } from "@/lib/site";

/**
 * The platform plus a domain expert and an onboarding project manager: the full
 * offer, shown wherever a page could otherwise read as software only.
 */
export function SolutionTeam({ standard, tone = "white" }: { standard?: string; tone?: "white" | "soft" }) {
  return (
    <section className={`${tone === "soft" ? "bg-soft" : "bg-white"} py-16 lg:py-20`} aria-labelledby="solution-team-heading">
      <div className="container-page">
        <SectionHeading
          eyebrow={SOLUTION_TEAM.eyebrow}
          title={<span id="solution-team-heading">{SOLUTION_TEAM.title}</span>}
          intro={SOLUTION_TEAM.intro}
          align="center"
        />
        <Stagger className="mt-10 grid gap-6 md:grid-cols-3">
          {SOLUTION_TEAM.roles.map((role) => (
            <StaggerItem key={role.title}>
              <div className="card h-full p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                  <Icon name={role.icon} className="h-6 w-6" />
                </span>
                <h3 className="mt-4 font-heading text-lg font-bold text-navy-900">
                  {standard && role.icon === "expert" ? `Your ${standard} domain expert` : role.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{role.detail}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
        <div className="mt-10 text-center">
          <Link href="/contact/" className="btn-primary" data-icc-cta="team">
            Meet the team behind the platform <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
