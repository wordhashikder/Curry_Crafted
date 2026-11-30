"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useDataSaver, useReducedMotion } from "@/lib/use-media";
import { cx } from "./ui";

/*
 * Homepage hero background: the supplied "Hero section" film (steaming curry on green velvet).
 *
 * - The poster (first frame of the film) is a priority next/image, so the hero paints immediately and is the LCP.
 *   The video sits on top in the same box and fades in once it is actually playing, so nothing shifts.
 * - Sources are attached after mount: 720p for phones, 1080p otherwise; WebM (VP9) first, MP4 (H.264) as fallback.
 * - Muted, looped, inline, no audio track. It pauses off-screen and in hidden tabs, and has a visible pause control (WCAG 2.2.2).
 * - Visitors who prefer reduced motion or are saving data get the still poster only.
 *
 * Used only by the homepage (src/app/page.tsx).
 */

const POSTER = "/videos/home/hero-poster.jpg";
const ALT = "A steaming bowl of creamy chicken tikka curry with fresh coriander, resting on deep green velvet";

export function HomeHeroVideo() {
  const reduced = useReducedMotion();
  const saver = useDataSaver();
  const allowed = !reduced && !saver;

  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [size, setSize] = useState<"720" | "1080" | null>(null);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  // Pick the rendition once, on the client, so only one file is downloaded.
  useEffect(() => {
    if (!allowed) return;
    const frame = window.requestAnimationFrame(() => setSize(window.matchMedia("(max-width: 767px)").matches ? "720" : "1080"));
    return () => window.cancelAnimationFrame(frame);
  }, [allowed]);

  // Pause while scrolled away or while the tab is hidden.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v || !size) return;
    if (!paused && visible && tabVisible) void v.play().catch(() => {});
    else v.pause();
  }, [size, paused, visible, tabVisible]);

  return (
    <div ref={wrap} className="absolute inset-0 overflow-hidden bg-forest">
      {/* Phones: the film sits in the lower part of the hero, under the headline. Larger screens: it fills the hero. */}
      <div className="absolute inset-x-0 bottom-0 h-[58%] lg:inset-0 lg:h-auto">
        <Image src={POSTER} alt={ALT} fill priority loading="eager" sizes="100vw" className="object-cover object-[64%_50%] lg:object-[60%_50%]" />
        {allowed && size && (
          <video
            key={size}
            ref={video}
            data-hero-video=""
            muted
            loop
            playsInline
            autoPlay
            preload="auto"
            poster={POSTER}
            aria-hidden="true"
            tabIndex={-1}
            onPlaying={() => setPlaying(true)}
            className={cx(
              "absolute inset-0 h-full w-full object-cover object-[64%_50%] transition-opacity duration-700 lg:object-[60%_50%]",
              playing ? "opacity-100" : "opacity-0",
            )}
          >
            <source src={`/videos/home/hero-${size}.webm`} type="video/webm" />
            <source src={`/videos/home/hero-${size}.mp4`} type="video/mp4" />
          </video>
        )}
        {/* Phones: blend the top edge of the film into the forest background behind the headline. */}
        <div className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-forest to-transparent lg:hidden" aria-hidden="true" />
      </div>

      {/* Keeps the headline legible over the film. */}
      <div className="hero-vignette" aria-hidden="true" />
      <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(10,26,17,0.86)_0%,rgba(10,26,17,0.5)_36%,transparent_62%)] lg:block" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-forest/60 to-transparent" aria-hidden="true" />

      {allowed && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? "Play background video" : "Pause background video"}
          className="absolute bottom-24 right-4 z-20 inline-flex h-10 items-center gap-2 rounded-btn border border-cream/25 bg-forest/60 px-4 text-xs font-semibold tracking-wide text-cream backdrop-blur transition-colors hover:border-gold hover:text-gold focus-visible:outline-gold md:bottom-28 lg:bottom-32 lg:right-8"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
            {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M3.5 2h3.2v12H3.5zM9.3 2h3.2v12H9.3z" />}
          </svg>
          {paused ? "Play video" : "Pause video"}
        </button>
      )}
    </div>
  );
}
