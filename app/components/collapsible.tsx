"use client";

import { useRef } from "react";
import type { ComponentPropsWithoutRef, MouseEvent, ReactNode } from "react";

export function Collapsible({ summary, summaryClassName = "disclosure tertiary", children, ...detailsProps }:
  ComponentPropsWithoutRef<"details"> & { summary: ReactNode; summaryClassName?: string }) {
  const content = useRef<HTMLDivElement>(null);
  const motion = useRef<{ animation: Animation; open: boolean } | null>(null);

  function toggle(event: MouseEvent<HTMLElement>) {
    const details = event.currentTarget.parentElement;
    const body = content.current;
    if (!(details instanceof HTMLDetailsElement) || !body) return;
    const previous = motion.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof body.animate !== "function" || (!previous && reduced)) return;

    event.preventDefault();
    const open = !details.open || previous?.open === false;
    const height = details.open ? body.getBoundingClientRect().height : 0;
    previous?.animation.cancel();
    motion.current = null;
    if (reduced) {
      details.open = open;
      return;
    }

    details.open = true;
    const animation = body.animate([
      { height: `${height}px`, overflow: "clip" },
      { height: open ? `${body.scrollHeight}px` : "0px", overflow: "clip" },
    ], { duration: 220, easing: "ease-in-out", fill: "both" });
    motion.current = { animation, open };
    animation.onfinish = () => {
      if (motion.current?.animation !== animation) return;
      if (!open) details.open = false;
      animation.cancel();
      motion.current = null;
    };
  }

  return <details {...detailsProps}>
    <summary className={summaryClassName} onClick={toggle}>{summary}</summary>
    <div className="disclosure-content" ref={content}>{children}</div>
  </details>;
}
