import type { Metadata } from "next";
import { BookingFromLink } from "@/components/ManageBooking";

export const metadata: Metadata = {
  title: "Your demo call",
  description: "View, reschedule or cancel the demo call you booked with ISO Certification Consultants, using the private link in your confirmation email.",
  robots: { index: false, follow: false },
};

export default function BookingPage() {
  return (
    <section className="min-h-screen bg-blueprint pb-20 pt-32 lg:pt-40">
      <div className="container-page max-w-2xl">
        <h1 className="mb-6 font-heading text-3xl font-bold text-navy-900 sm:text-4xl">Your demo call</h1>
        <div data-keep-clear className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_20px_60px_-40px_rgba(22,43,77,0.5)] sm:p-7 lg:p-9">
          <BookingFromLink />
        </div>
      </div>
    </section>
  );
}
