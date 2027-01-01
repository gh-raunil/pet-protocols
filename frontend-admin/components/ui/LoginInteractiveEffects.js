"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { LAMP_COLORS } from "./LoginLampToggle";

/**
 * Lightweight ambient mouse spotlight + subtle trailing cursor aura ring
 * for fine-pointer desktop devices on the login page.
 * Updates DOM CSS variables via rAF — zero React re-renders on mousemove.
 */
export default function LoginInteractiveEffects({
  colorId = "amber",
  isLampOn = true,
  cursorMode = "default", // "default" | "move" | "dragging" | "pull" | "interactive" | "input"
}) {
  const prefersReducedMotion = useReducedMotion();
  const [isFinePointer, setIsFinePointer] = useState(false);

  const ringRef = useRef(null);
  const dotRef = useRef(null);
  const glowRef = useRef(null);
  const gridHighlightRef = useRef(null);

  const targetPos = useRef({ x: -200, y: -200 });
  const currentPos = useRef({ x: -200, y: -200 });
  const visibleRef = useRef(false);
  const cursorModeRef = useRef(cursorMode);

  useEffect(() => {
    cursorModeRef.current = cursorMode;
  }, [cursorMode]);

  const palette = LAMP_COLORS[colorId] || LAMP_COLORS.amber;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(pointer: fine) and (hover: hover)");
    const update = () => setIsFinePointer(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isFinePointer || prefersReducedMotion) return;

    let rafId;
    const handleMove = (e) => {
      targetPos.current.x = e.clientX;
      targetPos.current.y = e.clientY;
      visibleRef.current = true;

      if (glowRef.current) {
        glowRef.current.style.setProperty("--mx", `${e.clientX}px`);
        glowRef.current.style.setProperty("--my", `${e.clientY}px`);
        glowRef.current.style.opacity = "1";
      }
      if (gridHighlightRef.current) {
        gridHighlightRef.current.style.setProperty("--mx", `${e.clientX}px`);
        gridHighlightRef.current.style.setProperty("--my", `${e.clientY}px`);
        gridHighlightRef.current.style.opacity = "1";
      }
    };

    const handleLeave = () => {
      visibleRef.current = false;
      if (glowRef.current) glowRef.current.style.opacity = "0";
      if (gridHighlightRef.current) gridHighlightRef.current.style.opacity = "0";
      if (ringRef.current) ringRef.current.style.opacity = "0";
      if (dotRef.current) dotRef.current.style.opacity = "0";
    };

    const tick = () => {
      const lerp = 0.16;
      currentPos.current.x += (targetPos.current.x - currentPos.current.x) * lerp;
      currentPos.current.y += (targetPos.current.y - currentPos.current.y) * lerp;

      if (visibleRef.current) {
        const mode = cursorModeRef.current;
        if (ringRef.current) {
          ringRef.current.style.transform = `translate3d(${currentPos.current.x}px, ${currentPos.current.y}px, 0) translate(-50%, -50%)`;
          ringRef.current.style.opacity = mode === "input" ? "0.18" : "1";
        }
        if (dotRef.current) {
          dotRef.current.style.transform = `translate3d(${targetPos.current.x}px, ${targetPos.current.y}px, 0) translate(-50%, -50%)`;
          dotRef.current.style.opacity = mode === "input" ? "0" : "0.9";
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.addEventListener("pointerleave", handleLeave);
    window.addEventListener("blur", handleLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerleave", handleLeave);
      window.removeEventListener("blur", handleLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, [isFinePointer, prefersReducedMotion]);

  if (!isFinePointer || prefersReducedMotion) return null;

  const ringSize =
    cursorMode === "pull"
      ? 48
      : cursorMode === "interactive"
      ? 46
      : 32;

  const badgeText = cursorMode === "pull" ? "Pull ↓" : "";

  return (
    <>
      {/* Subtle minimal mouse-hover spotlight across background */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none -z-10 transition-opacity duration-300"
        style={{
          opacity: 0,
          background: isLampOn
            ? `radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), ${palette.roomSecondary}, transparent 68%)`
            : `radial-gradient(380px circle at var(--mx, 50%) var(--my, 50%), ${palette.darkWash}, transparent 70%)`,
        }}
      />

      {/* Crisp architectural dot-grid illuminated only near cursor */}
      <div
        ref={gridHighlightRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none -z-10 transition-opacity duration-300"
        style={{
          opacity: 0,
          backgroundImage: isLampOn
            ? `radial-gradient(${palette.swatch}55 1px, transparent 1px)`
            : `radial-gradient(${palette.swatch}80 1px, transparent 1px)`,
          backgroundSize: "28px 28px",
          maskImage:
            "radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), rgba(0,0,0,0.95), transparent 72%)",
          WebkitMaskImage:
            "radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), rgba(0,0,0,0.95), transparent 72%)",
        }}
      />

      {/* Soft trailing cursor aura ring */}
      <div
        ref={ringRef}
        aria-hidden="true"
        style={{
          width: `${ringSize}px`,
          height: `${ringSize}px`,
          borderColor:
            cursorMode === "pull"
              ? palette.swatch
              : isLampOn
              ? `${palette.swatch}66`
              : `${palette.swatch}88`,
          backgroundColor:
            cursorMode === "pull"
              ? `${palette.swatch}1c`
              : cursorMode === "interactive"
              ? `${palette.swatch}12`
              : "transparent",
          opacity: 0,
          transition: "width 160ms ease, height 160ms ease, border-color 180ms ease, background-color 180ms ease, opacity 180ms ease",
        }}
        className="fixed top-0 left-0 z-[9999] rounded-full border pointer-events-none flex items-center justify-center"
      >
        {badgeText && (
          <span
            className="text-[9px] font-black uppercase tracking-wider leading-none"
            style={{ color: isLampOn ? "#1c1917" : palette.core }}
          >
            {badgeText}
          </span>
        )}
      </div>

      {/* Tiny crisp center cursor accent dot */}
      <div
        ref={dotRef}
        aria-hidden="true"
        style={{
          backgroundColor: palette.swatch,
          opacity: 0,
          transition: "opacity 160ms ease",
        }}
        className="fixed top-0 left-0 z-[9999] w-1.5 h-1.5 rounded-full pointer-events-none"
      />
    </>
  );
}
