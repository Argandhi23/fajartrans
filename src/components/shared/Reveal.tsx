"use client";

import { useEffect, useRef, useState } from "react";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  direction?: "up" | "left" | "none";
}

/**
 * Lightweight, cross-device scroll reveal (works identically on mobile HP and desktop).
 * Subtle 14px glide + opacity fade with automatic safety fallback so content never stays hidden.
 */
export default function Reveal({
  children,
  className = "",
  delayMs = 0,
  direction = "up",
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.01,
        rootMargin: "80px 0px 60px 0px",
      }
    );

    observer.observe(el);

    // Safety check in case element is already in view on mobile WebViews
    const rect = el.getBoundingClientRect();
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (rect.top < window.innerHeight * 0.96) {
      timer = setTimeout(() => setVisible(true), 40);
    }

    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const hiddenTransform =
    direction === "up"
      ? "translate-y-3.5"
      : direction === "left"
        ? "-translate-x-3"
        : "";

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
        visible
          ? "opacity-100 translate-y-0 translate-x-0"
          : `opacity-0 ${hiddenTransform}`
      } ${className}`}
    >
      {children}
    </div>
  );
}
