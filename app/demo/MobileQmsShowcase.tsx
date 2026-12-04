import Image from "next/image";

const modules = [
  {
    name: "Audits",
    title: "Capture evidence at receiving",
    benefit: "Work through the checklist and attach photos while the evidence is in front of you. Your team can pick up the finding from the same record.",
    image: "/media/demo/mobile/audits.webp",
    height: 1296,
    frameClass: "icc-mobile-device-audit",
    alt: "Receiving audit on a phone with checklist progress, findings, and an add evidence button",
  },
  {
    name: "Training & Competence",
    title: "Keep training on track across shifts",
    benefit: "Operators can see what’s due and acknowledge a revised work instruction. The completion record is there when a supervisor or auditor asks.",
    image: "/media/demo/mobile/training.webp",
    height: 1291,
    alt: "My Learning on a phone with due training, a revised welding procedure, and certificates",
  },
  {
    name: "Supplier Quality",
    title: "Follow up away from the plant",
    benefit: "Check a supplier’s approval status, scorecard, and open corrective actions before you discuss the next delivery.",
    image: "/media/demo/mobile/suppliers.webp",
    height: 1291,
    alt: "Supplier record on a phone with approval status, a performance scorecard, and an open corrective action",
  },
];

export function MobileQmsShowcase() {
  return (
    <section className="border-t border-slate-200 bg-[#eaf2f7]" aria-labelledby="mobile-qms-heading">
      <div className="mx-auto max-w-[1320px] px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
        <div className="grid items-end gap-3 md:grid-cols-[1fr_0.95fr] md:gap-8 lg:gap-16">
          <h2 id="mobile-qms-heading" className="max-w-[22ch] font-heading text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
            Your QMS goes where the work happens.
          </h2>
          <p className="max-w-[57ch] text-base leading-relaxed text-slate-600">
            Open ICC on a connected phone or tablet, any shift and wherever you’re working. A lean team can update the record on the spot and give the next shift the details it needs.
          </p>
        </div>

        <ul role="list" className="mt-6 grid gap-3 md:grid-cols-3 lg:mt-8 lg:gap-5">
          {modules.map(({ name, title, benefit, image, height, frameClass, alt }) => (
            <li
              key={name}
              className="grid grid-cols-[minmax(0,1fr)_37%] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:gap-5 sm:p-5 md:flex md:flex-col md:items-stretch md:p-4 lg:p-6"
            >
              <div>
                <p className="text-xs font-bold text-teal-700">{name}</p>
                <h3 className="mt-1 text-balance font-heading text-lg font-semibold leading-tight text-navy-950 min-[400px]:text-xl lg:text-2xl">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{benefit}</p>
              </div>
              <div className="grid min-w-0 place-items-center md:mt-auto">
                <div className={`aspect-[640/1291] w-full max-w-[186px] md:max-w-[148px] lg:max-w-[186px] ${frameClass ?? ""}`}>
                  <Image
                    src={image}
                    alt={alt}
                    width={640}
                    height={height}
                    sizes="(max-width: 767px) min(31vw, 186px), (max-width: 1023px) 148px, 186px"
                    className="h-auto w-full"
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
