"use client";

import { useRef, useState } from "react";

const media = "/media/demo";

export function CampaignVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activated, setActivated] = useState(false);
  const [failed, setFailed] = useState(false);

  function playOverview() {
    const video = videoRef.current;
    if (!video) return;

    const quality = window.matchMedia("(max-width: 767px)").matches ? "720" : "1080";
    video.src = `${media}/overview-${quality}.mp4`;
    video.controls = true;
    setActivated(true);
    video.focus();
    // Native controls remain available if the browser requires another gesture.
    void video.play().catch(() => {});
  }

  return (
    <figure className="min-w-0">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-ink-900 ring-1 ring-white/15">
        <video
          ref={videoRef}
          className="block h-full w-full object-contain"
          aria-label="ICC platform overview"
          poster={`${media}/overview-poster.webp`}
          preload="none"
          playsInline
          controls={activated}
          width={1920}
          height={1080}
          onError={() => setFailed(true)}
        >
          <track kind="captions" src={`${media}/overview.en.vtt`} srcLang="en" label="English" />
        </video>
        {!activated && (
          <button
            type="button"
            onClick={playOverview}
            aria-label="Play the 1 minute 42 second platform overview"
            className="icc-campaign-play group absolute inset-0 grid place-items-center"
          >
            <span className="grid h-14 w-14 place-items-center rounded-full bg-white text-navy-950 shadow-xl motion-safe:transition-transform motion-safe:group-hover:scale-105 sm:h-[68px] sm:w-[68px]">
              <svg className="ml-0.5 h-5 w-5 fill-current sm:h-6 sm:w-6" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 4.8v14.4L19 12z" />
              </svg>
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-300">
        <span className="font-medium text-white">Watch the platform overview</span>
        <span className="shrink-0 tabular-nums">1:42</span>
      </figcaption>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-slate-300">
          The video couldn’t load.{" "}
          <a className="underline underline-offset-4" href={`${media}/overview-720.mp4`}>Open the overview video</a>
        </p>
      )}
    </figure>
  );
}
