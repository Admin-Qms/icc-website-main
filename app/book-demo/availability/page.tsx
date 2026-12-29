import type { Metadata } from "next";
import { HostSchedule } from "./HostSchedule";

export const metadata: Metadata = {
  title: "Manage ICC demo availability",
  description: "Manage ICC demo availability in Toronto time. Open or block half-hour appointments for the next four weeks and review booked times.",
  robots: { index: false, follow: false },
};

export default function AvailabilityPage() {
  return (
    <section className="min-h-screen bg-slate-50 pb-16 pt-28 sm:pt-36">
      <div data-keep-clear className="container-page max-w-3xl">
        <span className="label label-line">ICC demo host</span>
        <h1 className="mt-3 font-heading text-3xl font-semibold text-navy-950 sm:text-4xl">
          Manage demo availability
        </h1>
        <p className="mt-2 text-slate-600">30-minute appointments in Toronto time (ET)</p>
        <HostSchedule />
      </div>
    </section>
  );
}
