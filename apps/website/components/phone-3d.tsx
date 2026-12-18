"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Resting pose of the device, in degrees. */
const REST = { x: 7, y: -20 };
/** How far the pointer can turn it from rest. */
const POINTER_RANGE = { x: 5, y: 9 };

/**
 * A phone drawn in CSS 3D. It turns in from the side once when the page loads,
 * leans a few degrees towards the pointer, and straightens as the page scrolls.
 * All of it is skipped when the visitor asks for reduced motion.
 */
export function Phone3D({ children, label, interactive = true }: { children: ReactNode; label: string; interactive?: boolean }) {
  const scene = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scene.current;
    if (!element || !interactive) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const target = { x: REST.x, y: REST.y };
    const current = { x: REST.x, y: REST.y };
    const pointer = { x: 0, y: 0 };
    let frame = 0;

    const retarget = () => {
      // 1 at the top of the page, 0 once the phone has scrolled most of the way out.
      const upright = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.7)));
      target.x = (REST.x - pointer.y * POINTER_RANGE.x) * (1 - upright);
      target.y = (REST.y + pointer.x * POINTER_RANGE.y) * (1 - upright);
      if (!frame) frame = requestAnimationFrame(step);
    };

    const step = () => {
      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;
      element.style.setProperty("--tilt-x", `${current.x.toFixed(2)}deg`);
      element.style.setProperty("--tilt-y", `${current.y.toFixed(2)}deg`);
      const moving = Math.abs(target.x - current.x) > 0.02 || Math.abs(target.y - current.y) > 0.02;
      frame = moving ? requestAnimationFrame(step) : 0;
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
      retarget();
    };

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", retarget, { passive: true });
    retarget();
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", retarget);
      cancelAnimationFrame(frame);
    };
  }, [interactive]);

  return (
    <div ref={scene} className="phone-scene" role="img" aria-label={label}>
      <div className="phone-entrance">
        <div className="phone-body" aria-hidden="true">
          {/* Stacked slabs give the device its thickness. */}
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="phone-slab" style={{ transform: `translateZ(${-(i + 1) * 1.5}px)` }} />
          ))}
          <span className="phone-button phone-button-power" />
          <span className="phone-button phone-button-volume" />
          <div className="phone-face">
            <div className="phone-screen">{children}</div>
            <span className="phone-island" />
            <span className="phone-glare" />
          </div>
        </div>
      </div>
      <span className="phone-floor" aria-hidden="true" />
    </div>
  );
}
