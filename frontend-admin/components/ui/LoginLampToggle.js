"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "./ThemeProvider";

export const LAMP_COLORS = {
  amber: {
    id: "amber",
    label: "Warm Amber",
    swatch: "#f59e0b",
    textLight: "#b45309",
    core: "#fef3c7",
    mid: "rgba(251, 191, 36, 0.36)",
    edge: "rgba(249, 115, 22, 0.14)",
    glow: "rgba(251, 191, 36, 0.85)",
    rim: "#f59e0b",
    roomWash: "rgba(251, 191, 36, 0.24)",
    roomSecondary: "rgba(249, 115, 22, 0.11)",
    darkWash: "rgba(249, 115, 22, 0.12)",
  },
  emerald: {
    id: "emerald",
    label: "Studio Green",
    swatch: "#10b981",
    textLight: "#047857",
    core: "#d1fae5",
    mid: "rgba(52, 211, 153, 0.34)",
    edge: "rgba(16, 185, 129, 0.14)",
    glow: "rgba(52, 211, 153, 0.85)",
    rim: "#10b981",
    roomWash: "rgba(16, 185, 129, 0.22)",
    roomSecondary: "rgba(5, 150, 105, 0.10)",
    darkWash: "rgba(16, 185, 129, 0.14)",
  },
  crimson: {
    id: "crimson",
    label: "Ruby Red",
    swatch: "#ef4444",
    textLight: "#b91c1c",
    core: "#fee2e2",
    mid: "rgba(248, 113, 113, 0.34)",
    edge: "rgba(220, 38, 38, 0.14)",
    glow: "rgba(248, 113, 113, 0.85)",
    rim: "#ef4444",
    roomWash: "rgba(239, 68, 68, 0.20)",
    roomSecondary: "rgba(249, 115, 22, 0.09)",
    darkWash: "rgba(239, 68, 68, 0.14)",
  },
};

const PULL_THRESHOLD = 28;
const MAX_PULL = 56;

/**
 * Fixed architectural studio pendant lamp with an interactive pull-cord wire.
 * - The lamp housing stays fixed cleanly in place (does not move when touched/dragged).
 * - Only pulling the beaded wire/cord downward >= 28px (or Enter/Space for keyboard users)
 *   triggers the spring pendulum sway and toggles Light (ON) / Dark (OFF) mode.
 */
export default function LoginLampToggle({
  colorId = "amber",
  onLampMove,
  onCursorStateChange,
}) {
  const { theme, toggleTheme, mounted } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const palette = LAMP_COLORS[colorId] || LAMP_COLORS.amber;

  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  const [lampPos, setLampPos] = useState({ x: 1158, y: 192 });

  const [pullOffset, setPullOffset] = useState(0);
  const [isPullingCord, setIsPullingCord] = useState(false);
  const [cordHint, setCordHint] = useState("");
  const [swayKey, setSwayKey] = useState(0);

  const cordDragStartRef = useRef(null);
  const hintTimerRef = useRef(null);

  const isDark = theme === "dark";
  const isLampOn = !isDark;

  const notifyParentPos = useCallback(
    (x, y, vw, vh) => {
      if (typeof onLampMove === "function") {
        onLampMove({
          x,
          y,
          xPct: vw > 0 ? Math.max(0, Math.min(100, (x / vw) * 100)) : 90,
          yPct: vh > 0 ? Math.max(0, Math.min(100, (y / vh) * 100)) : 24,
        });
      }
    },
    [onLampMove]
  );

  // Measure viewport & anchor lamp cleanly in fixed upper-right studio position
  useEffect(() => {
    const updateFixedPosition = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ width: vw, height: vh });

      const isMobile = vw < 768;
      const fixedX = isMobile ? Math.round(vw - 74) : Math.round(vw - Math.min(130, vw * 0.095));
      const fixedY = isMobile ? 104 : Math.round(Math.min(198, vh * 0.24));

      setLampPos({ x: fixedX, y: fixedY });
      notifyParentPos(fixedX, fixedY, vw, vh);
    };

    updateFixedPosition();
    window.addEventListener("resize", updateFixedPosition, { passive: true });
    return () => {
      window.removeEventListener("resize", updateFixedPosition);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, [notifyParentPos]);

  const showTemporaryHint = useCallback((msg, duration = 1500) => {
    setCordHint(msg);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setCordHint(""), duration);
  }, []);

  // ── PULL CORD WIRE (ONLY pulling down >= 28px toggles theme!) ──
  const clearHintTimer = useCallback(() => {
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  const handleCordPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (cordDragStartRef.current !== null) return;
    e.stopPropagation();
    clearHintTimer();
    cordDragStartRef.current = { startY: e.clientY, pointerId: e.pointerId };
    setIsPullingCord(true);
    setCordHint("Pull down ↓");
    onCursorStateChange?.("pull");
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  };

  const handleCordPointerMove = (e) => {
    const drag = cordDragStartRef.current;
    if (drag === null || drag.pointerId !== e.pointerId) return;
    const rawDelta = Math.max(0, e.clientY - drag.startY);
    const clamped = Math.min(MAX_PULL, rawDelta);
    setPullOffset(prefersReducedMotion ? (clamped >= PULL_THRESHOLD ? PULL_THRESHOLD : 0) : clamped);
    if (clamped >= PULL_THRESHOLD) {
      setCordHint(isLampOn ? "Release to switch OFF" : "Release to switch ON");
    } else {
      setCordHint("Pull down ↓");
    }
  };

  const handleCordPointerUp = (e) => {
    const drag = cordDragStartRef.current;
    if (drag === null || drag.pointerId !== e.pointerId) return;
    const deltaY = Math.max(0, e.clientY - drag.startY);
    cordDragStartRef.current = null;
    setIsPullingCord(false);
    setPullOffset(0);
    onCursorStateChange?.("default");

    if (deltaY >= PULL_THRESHOLD) {
      clearHintTimer();
      toggleTheme();
      if (!prefersReducedMotion) {
        setSwayKey((k) => k + 1);
      }
      setCordHint("");
    } else {
      // Short tap or gentle tug does NOT toggle the theme
      showTemporaryHint("Pull down to switch", 1600);
    }

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  };

  const handleCordPointerCancel = (e) => {
    const drag = cordDragStartRef.current;
    if (drag === null) return;
    if (e?.pointerId !== undefined && drag.pointerId !== e.pointerId) return;
    clearHintTimer();
    cordDragStartRef.current = null;
    setIsPullingCord(false);
    setPullOffset(0);
    onCursorStateChange?.("default");
    setCordHint("");
    try {
      if (e?.pointerId !== undefined) {
        e.currentTarget?.releasePointerCapture?.(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const handleCordKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleTheme();
      if (!prefersReducedMotion) {
        setSwayKey((k) => k + 1);
      }
    }
  };

  if (!mounted) {
    return null;
  }

  const isMobile = viewport.width < 768;
  const shadeWidth = isMobile ? 96 : 132;
  const shadeHeight = isMobile ? 54 : 74;
  const cableBottomY = Math.max(12, lampPos.y - shadeHeight * 0.65);

  const pullProgress = Math.min(1, pullOffset / PULL_THRESHOLD);
  const pastThreshold = pullOffset >= PULL_THRESHOLD;

  return (
    <>
      {/* Light Cone Layer (sits at z-0 BEHIND the login card so text is never obscured) */}
      <div
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div
          style={{
            left: `${lampPos.x}px`,
            top: `${lampPos.y + (isMobile ? 21 : 27)}px`,
            transform: "translate(-50%, 0)",
          }}
          className="fixed pointer-events-none"
        >
          <motion.div
            initial={false}
            animate={{
              opacity: isLampOn ? 1 : 0.24,
              scaleY: isLampOn ? 1 : 0.72,
              scaleX: isLampOn ? 1 : 0.85,
            }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
            style={{
              transformOrigin: "50% 0%",
              clipPath: "polygon(40.8% 0%, 59.2% 0%, 100% 100%, 0% 100%)",
              background: isLampOn
                ? `linear-gradient(180deg, ${palette.mid} 0%, ${palette.edge} 34%, rgba(255,255,255,0) 92%)`
                : `linear-gradient(180deg, ${palette.darkWash} 0%, rgba(0,0,0,0) 78%)`,
            }}
            className="w-[360px] h-[360px] md:w-[560px] md:h-[520px]"
          />
        </div>
      </div>

      {/* Fixed Pendant Lamp Hardware + Interactive Pull Wire */}
      <div className="fixed inset-0 pointer-events-none z-30 overflow-hidden select-none">
        {/* Straight Plumb Ceiling Cable SVG */}
        <svg
          className="fixed inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {isLampOn && (
            <line
              x1={lampPos.x + 3}
              y1={0}
              x2={lampPos.x + 3}
              y2={cableBottomY}
              stroke="rgba(28,25,23,0.14)"
              strokeWidth="5"
              strokeLinecap="round"
            />
          )}
          <line
            x1={lampPos.x}
            y1={0}
            x2={lampPos.x}
            y2={cableBottomY}
            stroke={isLampOn ? "#44403c" : "#71717a"}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Ceiling Canopy Mount */}
          <path
            d={`M ${lampPos.x - 28} 0 L ${lampPos.x + 28} 0 L ${lampPos.x + 20} 11 Q ${lampPos.x} 14 ${lampPos.x - 20} 11 Z`}
            fill={isLampOn ? "#292524" : "#27272a"}
            stroke={isLampOn ? palette.rim : "rgba(255,255,255,0.22)"}
            strokeOpacity={isLampOn ? 0.55 : 1}
            strokeWidth="1.1"
          />
        </svg>

        {/* Fixed Lamp Shade Assembly */}
        <div
          style={{
            left: `${lampPos.x}px`,
            top: `${lampPos.y}px`,
            transform: "translate(-50%, -50%)",
          }}
          className="fixed flex flex-col items-center pointer-events-none"
        >
          {/* Gentle subtle sway only after cord pull */}
          <motion.div
            key={swayKey}
            initial={false}
            animate={
              prefersReducedMotion || swayKey === 0
                ? { rotate: 0 }
                : { rotate: [0, -5, 3.4, -1.8, 0.8, 0] }
            }
            transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "50% 8%" }}
            className="relative flex flex-col items-center"
          >
            {/* Fixed Sculpted Pendant Shade SVG (non-draggable) */}
            <svg
              width={shadeWidth}
              height={shadeHeight + 18}
              viewBox="0 0 132 92"
              fill="none"
              className="overflow-visible pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="shadeBodyGrad" x1="0" y1="0" x2="1" y2="0.4">
                  <stop offset="0%" stopColor={isLampOn ? "#3f3832" : "#27272f"} />
                  <stop offset="32%" stopColor={isLampOn ? "#26221e" : "#181a24"} />
                  <stop offset="68%" stopColor={isLampOn ? "#1c1917" : "#12141c"} />
                  <stop offset="100%" stopColor={isLampOn ? "#362f2a" : "#232530"} />
                </linearGradient>
                <linearGradient id="brassCollarGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#92400e" />
                  <stop offset="35%" stopColor="#fbbf24" />
                  <stop offset="65%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#78350f" />
                </linearGradient>
                <radialGradient id="innerBowlGrad" cx="50%" cy="25%" r="65%">
                  <stop offset="0%" stopColor={isLampOn ? palette.core : "#1f2433"} />
                  <stop offset="55%" stopColor={isLampOn ? palette.swatch : "#11131b"} stopOpacity={isLampOn ? 0.85 : 1} />
                  <stop offset="100%" stopColor={isLampOn ? "#7c2d12" : "#090b10"} />
                </radialGradient>
              </defs>

              <rect x="61" y="0" width="10" height="8" rx="3" fill={isLampOn ? "#44403c" : "#3f3f46"} />
              <path d="M51 7 C51 5, 81 5, 81 7 L83 22 L49 22 Z" fill="url(#brassCollarGrad)" />
              <line x1="51" y1="12" x2="81" y2="12" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
              <line x1="50" y1="17" x2="82" y2="17" stroke="rgba(0,0,0,0.35)" strokeWidth="1" />

              <path
                d="M44 24 C44 19, 88 19, 88 24 L92 31 L40 31 Z"
                fill="url(#shadeBodyGrad)"
                stroke={isLampOn ? palette.rim : "rgba(255,255,255,0.18)"}
                strokeOpacity={isLampOn ? 0.45 : 1}
                strokeWidth="0.9"
              />

              <path
                d="M40 30 C30 33, 18 48, 8 69 C6.5 72.5, 9 75, 13 75 L119 75 C123 75, 125.5 72.5, 124 69 C114 48, 102 33, 92 30 Z"
                fill="url(#shadeBodyGrad)"
                stroke={isLampOn ? palette.rim : "rgba(255,255,255,0.14)"}
                strokeOpacity={isLampOn ? 0.55 : 1}
                strokeWidth="1.2"
              />

              <path
                d="M44 35 C34 40, 25 52, 18 67"
                stroke="#ffffff"
                strokeWidth="2.8"
                strokeLinecap="round"
                opacity={isLampOn ? 0.16 : 0.09}
              />
              <path
                d="M21 59 Q66 64 111 59"
                stroke={isLampOn ? palette.swatch : "#52525b"}
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity={isLampOn ? 0.9 : 0.45}
              />

              <ellipse
                cx="66"
                cy="74.5"
                rx="53"
                ry="8.2"
                fill="url(#innerBowlGrad)"
                stroke={isLampOn ? palette.core : "rgba(255,255,255,0.16)"}
                strokeWidth="0.9"
              />

              <g>
                <circle
                  cx="66"
                  cy="79"
                  r={isLampOn ? 34 : 14}
                  fill={isLampOn ? palette.mid : palette.darkWash}
                  opacity={isLampOn ? 0.9 : 0.35}
                  className="transition-all duration-500"
                />
                <path
                  d="M57 71 C55 77, 54 83, 60 88 C63 90.5, 69 90.5, 72 88 C78 83, 77 77, 75 71 Z"
                  fill={isLampOn ? palette.core : "rgba(39,39,42,0.88)"}
                  stroke={isLampOn ? palette.swatch : "rgba(255,255,255,0.28)"}
                  strokeWidth="1.1"
                  className="transition-all duration-400"
                />
                <path
                  d="M62 74 L63 82 Q66 78 66 84 Q66 78 69 82 L70 74"
                  stroke={isLampOn ? "#ffffff" : "#71717a"}
                  strokeWidth={isLampOn ? 1.8 : 1.1}
                  strokeLinecap="round"
                  fill="none"
                  opacity={isLampOn ? 1 : 0.55}
                />
                <path
                  d="M60 76 C59 80, 59.5 83, 61.5 85"
                  stroke="#ffffff"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity={isLampOn ? 0.75 : 0.25}
                />
              </g>
            </svg>

            {/* ── INTERACTIVE PULL WIRE (anchored firmly inside right shade rim) ── */}
            <div
              className="absolute top-[56px] md:top-[73px] left-[calc(50%+30px)] md:left-[calc(50%+44px)] -translate-x-1/2 w-0 flex flex-col items-center pointer-events-none"
            >
              {/* Stretchy wire anchored at top */}
              <motion.div
                aria-hidden="true"
                animate={{
                  scaleY: 1 + pullOffset / 28,
                }}
                transition={
                  isPullingCord
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 520, damping: 16, mass: 0.65 }
                }
                style={{
                  transformOrigin: "50% 0%",
                  backgroundColor: pastThreshold
                    ? palette.core
                    : isLampOn
                    ? palette.swatch
                    : "#a1a1aa",
                }}
                className="w-[2px] h-[28px] md:h-[34px] shrink-0 transition-colors duration-300"
              />

              {/* Interactive Beaded Chain + Finial Handle (pull >= 28px OR Enter/Space!) */}
              <motion.button
                type="button"
                onPointerDown={handleCordPointerDown}
                onPointerMove={handleCordPointerMove}
                onPointerUp={handleCordPointerUp}
                onPointerCancel={handleCordPointerCancel}
                onLostPointerCapture={handleCordPointerCancel}
                onKeyDown={handleCordKeyDown}
                onMouseEnter={() => {
                  if (!isPullingCord) onCursorStateChange?.("pull");
                }}
                onMouseLeave={() => {
                  if (!isPullingCord) onCursorStateChange?.("default");
                }}
                aria-pressed={isLampOn}
                aria-label={
                  isLampOn
                    ? "Pull cord downward to turn lamp off and switch to dark mode"
                    : "Pull cord downward to turn lamp on and switch to light mode"
                }
                animate={{ y: pullOffset }}
                transition={
                  isPullingCord
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 520, damping: 16, mass: 0.65 }
                }
                className="pointer-events-auto relative -mt-1.5 w-11 h-12 shrink-0 flex flex-col items-center justify-start cursor-ns-resize touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-full group"
              >
                <div className="flex flex-col items-center gap-[3px] pointer-events-none" aria-hidden="true">
                  {[0, 1, 2, 3].map((dot) => (
                    <span
                      key={dot}
                      style={{
                        backgroundColor: pastThreshold
                          ? palette.core
                          : isLampOn
                          ? palette.swatch
                          : "#d4d4d8",
                        borderColor: isLampOn ? palette.rim : "rgba(82,82,91,0.7)",
                      }}
                      className="w-[4px] h-[4px] rounded-full border transition-colors duration-300"
                    />
                  ))}
                </div>

                <div
                  className="relative mt-0.5 w-5 h-6 rounded-full border shadow-md flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
                  style={{
                    background: pastThreshold
                      ? palette.core
                      : isLampOn
                      ? `linear-gradient(145deg, ${palette.core}, ${palette.swatch})`
                      : "linear-gradient(145deg, #f4f4f5, #71717a)",
                    borderColor: pastThreshold ? palette.swatch : isLampOn ? palette.rim : "rgba(255,255,255,0.55)",
                    boxShadow: pastThreshold
                      ? `0 0 18px ${palette.glow}`
                      : isLampOn
                      ? `0 2px 10px ${palette.mid}`
                      : "0 2px 8px rgba(0,0,0,0.45)",
                  }}
                >
                  <span className="w-1.5 h-2 rounded-full bg-white/80 -mt-1" />
                  {isPullingCord && (
                    <span
                      aria-hidden="true"
                      className="absolute -inset-1.5 rounded-full border-2 pointer-events-none"
                      style={{
                        borderColor: pastThreshold ? palette.swatch : "rgba(161,161,170,0.5)",
                        transform: `scale(${0.92 + pullProgress * 0.25})`,
                        opacity: 0.4 + pullProgress * 0.6,
                      }}
                    />
                  )}
                </div>
              </motion.button>

              {/* Pull feedback pill centered neatly BELOW the finial (never overlaps card or clips right edge!) */}
              {(cordHint || isPullingCord) && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: pullOffset }}
                  className={`pointer-events-none absolute top-[84px] md:top-[96px] right-[-18px] whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-md ${
                    pastThreshold
                      ? "bg-stone-900 text-white border-white/25"
                      : isLampOn
                      ? "bg-white/95 text-stone-800 border-stone-200"
                      : "bg-zinc-900/95 text-zinc-200 border-white/15"
                  }`}
                >
                  {cordHint || "Pull down ↓"}
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </>
  );
}
