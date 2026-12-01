"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useDataSaver, useReducedMotion } from "@/lib/use-media";
import { cx } from "./ui";

/*
 * Hero: a looping brand film of the steaming bowl.
 *
 *  - The poster (the film's first frame) is a real next/image, so it is the LCP element and the hero is complete
 *    before a single video byte arrives. A <video> with no frame yet is transparent, so the film simply takes over
 *    from the identical poster frame, with no flash and no state to miss if playback starts before hydration.
 *  - The film is encoded as a seamless loop (its last second dissolves into its first), so it plays as one
 *    continuous, non-stop animation with no visible restart.
 *  - A 1080p file is served to large screens and a 720p file to phones and tablets.
 *  - It stays a still image for visitors who prefer reduced motion or are saving data, and it pauses while
 *    off-screen or from the visible control (WCAG 2.2.2).
 */

const POSTER = "/images/hero-poster.jpg";
const ALT = "A steaming bowl of creamy tikka curry with fresh coriander, resting on deep green velvet";

export function HeroMedia() {
  const reduced = useReducedMotion();
  const saver = useDataSaver();
  const allowed = !reduced && !saver;

  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const running = allowed && !paused;

  // Play only while the hero is on screen.
  useEffect(() => {
    const el = stage.current;
    if (!el || !allowed) return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [allowed]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (running && onScreen) void v.play().catch(() => {});
    else v.pause();
  }, [running, onScreen]);

  return (
    <div ref={stage} className={cx("hero-stage", !running && "is-paused")} data-paused={!running}>
      <div className="hero-cam">
        <Image src={POSTER} alt={ALT} fill priority loading="eager" sizes="(min-width: 1024px) 100vw, 140vw" className="hero-layer" />
        {allowed && (
          <video
            ref={video}
            muted
            loop
            autoPlay
            playsInline
            preload="auto"
            aria-hidden="true"
            tabIndex={-1}
            disablePictureInPicture
            className="hero-layer"
          >
            <source src="/videos/hero-1080.mp4" type="video/mp4" media="(min-width: 1024px)" />
            <source src="/videos/hero-720.mp4" type="video/mp4" />
          </video>
        )}
      </div>
      <div className="hero-grain" aria-hidden="true" />
      <div className="hero-vignette" aria-hidden="true" />
      <div className="hero-scrim" aria-hidden="true" />

      {allowed && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="absolute right-4 top-4 z-20 inline-flex h-11 items-center lg:bottom-24 lg:top-auto lg:h-10 gap-2 rounded-btn border border-cream/25 bg-forest/60 px-4 text-xs font-semibold tracking-wide text-cream backdrop-blur transition-colors hover:bg-forest/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
            {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M3.500 2h3.200v12H3.500zM9.300 2h3.200v12H9.300z" />}
          </svg>
          {paused ? "Play motion" : "Pause motion"}
        </button>
      )}
    </div>
  );
}
