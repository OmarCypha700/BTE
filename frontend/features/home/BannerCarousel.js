"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Children, useEffect, useRef, useState, useSyncExternalStore } from "react";

const DELAY = 7000;
const REDUCED = "(prefers-reduced-motion: reduce)";
const button = "grid size-11 place-items-center rounded-full border border-field bg-white hover:border-brand hover:text-brand";

function watchMotion(notify) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/** Swipeable banners. Scrolling is native; the script adds buttons, dots and timed advance. */
export function BannerCarousel({ children }) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const track = useRef(null);
  const target = useRef(null); // the slide being scrolled to, so quick clicks add up
  const byVisitor = useRef(false);
  const settle = useRef(null);
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [message, setMessage] = useState("");
  // The server assumes reduced motion, so nothing moves before the browser has answered.
  const reduced = useSyncExternalStore(watchMotion, () => window.matchMedia(REDUCED).matches, () => true);
  const playing = !reduced && !stopped;

  const leftOf = (slide) => slide.offsetLeft - track.current.firstElementChild.offsetLeft;

  function scrollToSlide(next) {
    const to = (next + count) % count;
    const left = leftOf(track.current.children[to]);
    // Already there means no scroll events, so there is nothing to wait for.
    target.current = Math.abs(track.current.scrollLeft - left) < 1 ? null : to;
    setIndex(to);
    track.current.scrollTo({ left });
  }

  /** A visitor who takes over is not moved again until they press play. */
  function takeOver() {
    byVisitor.current = true;
    setStopped(true);
  }

  function choose(next) {
    takeOver();
    scrollToSlide(next);
  }

  function onScroll() {
    const position = track.current.scrollLeft;
    const distances = [...track.current.children].map((slide) => Math.abs(leftOf(slide) - position));
    const nearest = distances.indexOf(Math.min(...distances));
    // A scroll the script did not start is a swipe, trackpad or key press.
    if (target.current === null) {
      takeOver();
      setIndex(nearest);
    }
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      target.current = null;
      setIndex(nearest);
      if (byVisitor.current) setMessage(`Slide ${nearest + 1} of ${count}`);
    }, 150);
  }

  useEffect(() => () => clearTimeout(settle.current), []);

  useEffect(() => {
    if (!playing || hovered || focused) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      byVisitor.current = false;
      scrollToSlide(index + 1);
    }, DELAY);
    return () => clearInterval(timer);
  });

  return (
    <section aria-label="Promotions" aria-roledescription="carousel" className="shell flex flex-col pt-3">
      {/* Before the slides for keyboard and screen reader users, shown under them. */}
      <div className="order-last mt-2 flex flex-wrap items-center justify-center gap-1">
        <button type="button" aria-label="Previous slide" onClick={() => choose((target.current ?? index) - 1)} className={button}>
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        {slides.map((slide, number) => (
          <button
            key={slide.key}
            type="button"
            aria-label={`Go to slide ${number + 1}`}
            aria-current={number === index ? "true" : undefined}
            onClick={() => choose(number)}
            className="group grid h-11 min-w-7 place-items-center px-1"
          >
            <span className="block h-2.5 w-2.5 rounded-full bg-field group-aria-current:w-6 group-aria-current:bg-brand" />
          </button>
        ))}
        <button type="button" aria-label="Next slide" onClick={() => choose((target.current ?? index) + 1)} className={button}>
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
        {!reduced && (
          <button type="button" aria-label={playing ? "Pause slides" : "Play slides"} onClick={() => setStopped(playing)} className={`${button} ml-2`}>
            {playing ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
          </button>
        )}
      </div>
      <div
        ref={track}
        role="group"
        aria-label="Slides"
        tabIndex={0}
        onScroll={onScroll}
        onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain rounded-2xl [scrollbar-width:none] motion-safe:scroll-smooth"
      >
        {slides.map((slide, number) => (
          <div key={slide.key} role="group" aria-roledescription="slide" aria-label={`${number + 1} of ${count}`} className="min-w-0 shrink-0 basis-full snap-center">
            {slide}
          </div>
        ))}
      </div>
      <p role="status" className="sr-only">
        {message}
      </p>
    </section>
  );
}
