"use client";

import React, { useEffect, useState, useMemo } from "react";
import { RotateCcw } from "lucide-react";

/**
 * Lightweight, buttery-smooth 3.8s Order Confirmation Animation:
 * - NO heavy GPU compositing hints (no `will-change`, no `translate3d`, no nested `preserve-3d`)
 * - Rich tactile 3D LOOK on the delivery box using multi-tone isometric shading, beveled lid,
 *   inner cavity depth, soft rim highlights, dark clasp straps, and real Pet Protocols logo1 emblem
 * - Single unbroken 3.8s nonstop timeline (zero mid-animation pauses or React phase swaps)
 * - Exact 3D Delivery Boy & Scooter PNG assets with seamless rack lock & crossfade
 */
const TOTAL_DURATION_MS = 3800;

const RIDER_EMPTY_SRC = "/Delivery_Boy_Logo/Scooter_Delivery_Rider_empty_rack.png";
const RIDER_LOGO_SRC = "/Delivery_Boy_Logo/Scooter_Delivery_Rider_logo.png";
const MAIN_LOGO_SRC = "/images/logo1_circle.png";

function getFallbackEmoji(name = "") {
  const n = name.toLowerCase();
  if (n.includes("burger")) return "🍔";
  if (n.includes("pizza")) return "🍕";
  if (n.includes("momo") || n.includes("dumpling")) return "🥟";
  if (n.includes("frie") || n.includes("fry")) return "🍟";
  if (n.includes("drink") || n.includes("mojito") || n.includes("soda") || n.includes("cola")) return "🥤";
  if (n.includes("samosa") || n.includes("puff")) return "🥟";
  if (n.includes("cake") || n.includes("kalakand") || n.includes("jamun") || n.includes("sweet")) return "🍰";
  return "🍽️";
}

function FoodDropChip({ item, index, total }) {
  const [imgError, setImgError] = useState(false);

  const startX = total === 1 ? 0 : total === 2 ? (index === 0 ? -30 : 30) : (index - 1) * 34;
  const startTilt = total === 1 ? 0 : index === 0 ? -7 : index === 1 ? 6 : -4;
  const delayMs = 140 + index * 160;

  return (
    <div
      className="pp-s-food absolute left-1/2 top-0 pointer-events-none"
      style={{
        "--fx": `${startX}px`,
        "--ftilt": `${startTilt}deg`,
        animationDelay: `${delayMs}ms`,
      }}
    >
      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-white p-[2px] border-2 border-[#f97316] shadow-md flex items-center justify-center">
        {item?.image && !imgError ? (
          <img
            src={item.image}
            alt={item.name || "Ordered food"}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover rounded-[12px]"
          />
        ) : (
          <span className="text-2xl leading-none select-none" aria-hidden="true">
            {getFallbackEmoji(item?.name)}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Tactile 3D-LOOK Delivery Box (no heavy CSS preserve-3d!).
 * Uses crisp 2.5D isometric side depth, top rim highlight, recessed inner cavity,
 * beveled lid lip, two signature dark clasp straps, and real circular Pet Protocols logo.
 */
function DeliveryBox3DLook() {
  return (
    <div className="relative w-[134px] h-[98px] select-none pointer-events-none">
      {/* Inner recessed cavity visible while flaps are open */}
      <div className="pp-s-cavity absolute left-[6px] top-[0px] w-[104px] h-[18px] rounded-t-[8px] bg-gradient-to-b from-[#4a1808] via-[#7c2d12] to-[#9a3412] border-x border-t border-[#3b1206]" />

      {/* Right 3D Shaded Side Wall (angled depth matching Scooter_Delivery_Rider.png!) */}
      <div
        className="absolute right-[4px] top-[14px] w-[24px] h-[82px] border-y-2 border-r-2 border-[#a8380a] rounded-r-[8px]"
        style={{
          background: "linear-gradient(180deg, #ff9d42 0%, #e6610c 22%, #c94e04 75%, #ad3f03 100%)",
          transform: "skewY(-14deg)",
          transformOrigin: "left bottom",
        }}
      >
        {/* Side lid seam */}
        <div className="absolute top-[16px] inset-x-0 h-[2px] bg-[#8f2e05]/70" />
        {/* Side recessed handle grip */}
        <div className="absolute top-[36px] left-1/2 -translate-x-1/2 w-[10px] h-[6px] rounded-full bg-[#6d2206]/45" />
      </div>

      {/* Hinged Left Flap (swings UP & OUT cleanly, then folds shut flat) */}
      <div className="pp-s-flap-left absolute left-[4px] top-[10px] w-[54px] h-[16px] rounded-tl-[7px] border-2 border-[#b93e0b] bg-gradient-to-t from-[#f97316] to-[#ffc27a] shadow-sm" />

      {/* Hinged Right Flap */}
      <div className="pp-s-flap-right absolute left-[56px] top-[10px] w-[54px] h-[16px] rounded-tr-[7px] border-2 border-[#b93e0b] bg-gradient-to-t from-[#ea6910] to-[#ffbe73] shadow-sm" />

      {/* Main Front 3D Face */}
      <div className="absolute left-[4px] top-[16px] w-[108px] h-[80px] rounded-[11px] border-2 border-[#b93e0b] bg-gradient-to-br from-[#ff9838] via-[#f97316] to-[#da5604] shadow-[0_10px_22px_rgba(124,45,18,0.28),inset_0_2px_0_rgba(255,235,205,0.55),inset_0_-6px_12px_rgba(154,52,18,0.3)] flex flex-col items-center justify-center overflow-hidden">
        {/* Beveled Top Lid Band */}
        <div className="absolute top-0 inset-x-0 h-[18px] bg-gradient-to-b from-[#ffb76b] via-[#ff922e] to-[#f26c0e] border-b border-[#b03c0a]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]" />

        {/* Soft diagonal specular highlight */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "linear-gradient(120deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.06) 36%, transparent 37%)",
          }}
        />

        {/* Two signature dark clasp straps (snap down when flaps shut!) */}
        <div className="pp-s-clasp absolute top-0 left-[17px] w-[9px] h-[22px] rounded-b-[4px] bg-gradient-to-b from-[#554e49] to-[#26221f] border border-[#1a1715]/50 shadow-sm" />
        <div className="pp-s-clasp absolute top-0 right-[17px] w-[9px] h-[22px] rounded-b-[4px] bg-gradient-to-b from-[#554e49] to-[#26221f] border border-[#1a1715]/50 shadow-sm" />

        {/* Real Main Pet Protocols Circular Logo Sticker */}
        <div className="relative z-10 mt-[14px] w-[46px] h-[46px] rounded-full overflow-hidden bg-[#1a1a1a] border border-[#ffcb8a]/70 shadow-[0_3px_8px_rgba(80,24,0,0.4)]">
          <img
            src={MAIN_LOGO_SRC}
            alt="Pet Protocols Logo"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Subtle Closed Top Lid Thickness Cap (fades in when flaps close flat) */}
      <div
        className="pp-s-lid-cap absolute left-[6px] top-[7px] w-[124px] h-[11px] rounded-t-[7px] border-t-2 border-x-2 border-[#b93e0b] bg-gradient-to-r from-[#ffbf78] via-[#ffa44a] to-[#eb6d15]"
        style={{
          clipPath: "polygon(0 100%, 14px 0, 100% 0, 86% 100%)",
        }}
      />
    </div>
  );
}

/**
 * Lightweight, buttery-smooth, zero-pause 3.8s Order Confirmation Sequence.
 */
export default function OrderPackingDeliveryAnimation({
  items = [],
  onComplete,
  onSkip,
}) {
  const [caption, setCaption] = useState("Packing your meal...");

  const previewItems = useMemo(() => {
    if (Array.isArray(items) && items.length > 0) {
      return items.slice(0, 3);
    }
    return [
      { name: "Burger", image: null },
      { name: "Pizza", image: null },
      { name: "Samosa", image: null },
    ];
  }, [items]);

  // Preload exact PNG assets for instant flicker-free swap
  useEffect(() => {
    if (typeof window === "undefined") return;
    [RIDER_EMPTY_SRC, RIDER_LOGO_SRC, MAIN_LOGO_SRC].forEach((src) => {
      const preload = new window.Image();
      preload.src = src;
    });
  }, []);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      onComplete?.();
      return;
    }

    const t1 = setTimeout(() => setCaption("Sealing & loading..."), 1150);
    const t2 = setTimeout(() => setCaption("On the way!"), 2650);
    const tDone = setTimeout(() => onComplete?.(), TOTAL_DURATION_MS);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(tDone);
    };
  }, [onComplete]);

  return (
    <div className="w-full flex flex-col items-center relative">
      <style jsx global>{`
        /* ── 1. LIGHTWEIGHT CAMERA MOVEMENT (plain 2D translate/scale, zero GPU thrash) ── */
        .pp-s-camera {
          transform-origin: 50% 62%;
          animation: ppSmoothCam 3800ms cubic-bezier(0.25, 0.1, 0.25, 1) forwards;
        }
        @keyframes ppSmoothCam {
          0%   { transform: translate(0px, -6px) scale(1.16); }
          18%  { transform: translate(0px, 2px) scale(1.02); }
          36%  { transform: translate(0px, 0px) scale(1.08); }
          56%  { transform: translate(12px, 0px) scale(0.96); }
          72%  { transform: translate(-2px, 2px) scale(1.02); }
          76%  { transform: translate(-4px, 4px) scale(1.03); }
          100% { transform: translate(-18px, 0px) scale(0.96); }
        }

        /* ── 2. PARALLAX CLOUDS & ROAD ── */
        .pp-s-cloud-far {
          animation: ppSmoothCloudFar 3800ms linear forwards;
        }
        .pp-s-cloud-near {
          animation: ppSmoothCloudNear 3800ms linear forwards;
        }
        @keyframes ppSmoothCloudFar {
          0%   { transform: translateX(0px); }
          45%  { transform: translateX(-16px); }
          100% { transform: translateX(-82px); }
        }
        @keyframes ppSmoothCloudNear {
          0%   { transform: translateX(0px); }
          45%  { transform: translateX(-30px); }
          100% { transform: translateX(-140px); }
        }

        .pp-s-road-dashes {
          background: repeating-linear-gradient(
            90deg,
            rgba(255,255,255,0.85) 0px,
            rgba(255,255,255,0.85) 26px,
            transparent 26px,
            transparent 54px
          );
          animation: ppSmoothRoad 3800ms linear forwards;
        }
        @keyframes ppSmoothRoad {
          0%, 35%  { transform: translateX(0px); }
          68%, 74% { transform: translateX(-108px); }
          100%     { transform: translateX(-324px); }
        }

        /* ── 3. FOOD DROPS (starts immediately at t=140ms) ── */
        .pp-s-food {
          opacity: 0;
          animation: ppSmoothFoodDrop 840ms cubic-bezier(0.32, 0.04, 0.36, 1) forwards;
        }
        @keyframes ppSmoothFoodDrop {
          0%   { opacity: 0; transform: translate(calc(-50% + var(--fx, 0px)), -42px) scale(0.8) rotate(var(--ftilt, 0deg)); }
          20%  { opacity: 1; }
          72%  { opacity: 1; transform: translate(-50%, 62px) scale(1) rotate(0deg); }
          92%  { opacity: 0.9; transform: translate(-50%, 96px) scale(0.72) rotate(0deg); }
          100% { opacity: 0; transform: translate(-50%, 108px) scale(0.34) rotate(0deg); }
        }

        /* ── 4. 3D-LOOK BOX FLAPS, CAVITY, LID CAP & CLASPS ── */
        .pp-s-cavity {
          animation: ppSmoothCavity 3800ms linear forwards;
        }
        @keyframes ppSmoothCavity {
          0%, 28%   { opacity: 1; }
          39%, 100% { opacity: 0; }
        }

        .pp-s-flap-left {
          transform-origin: left bottom;
          animation: ppSmoothFlapL 3800ms cubic-bezier(0.32, 1.25, 0.58, 1) forwards;
        }
        .pp-s-flap-right {
          transform-origin: right bottom;
          animation: ppSmoothFlapR 3800ms cubic-bezier(0.32, 1.25, 0.58, 1) forwards;
        }
        @keyframes ppSmoothFlapL {
          0%, 28%   { transform: rotate(-116deg); opacity: 1; }
          39%       { transform: rotate(0deg); opacity: 1; }
          41%, 100% { transform: rotate(0deg); opacity: 0; }
        }
        @keyframes ppSmoothFlapR {
          0%, 28%   { transform: rotate(116deg); opacity: 1; }
          39%       { transform: rotate(0deg); opacity: 1; }
          41%, 100% { transform: rotate(0deg); opacity: 0; }
        }

        .pp-s-lid-cap {
          animation: ppSmoothLidCap 3800ms ease-out forwards;
        }
        @keyframes ppSmoothLidCap {
          0%, 34%   { opacity: 0; transform: translateY(-4px); }
          41%, 100% { opacity: 1; transform: translateY(0px); }
        }

        .pp-s-clasp {
          transform-origin: top center;
          animation: ppSmoothClasp 3800ms cubic-bezier(0.34, 1.45, 0.64, 1) forwards;
        }
        @keyframes ppSmoothClasp {
          0%, 33%   { transform: scaleY(0); opacity: 0; }
          40%, 100% { transform: scaleY(1); opacity: 1; }
        }

        /* ── 5. SINGLE UNBROKEN BOX FLIGHT (smooth 2D arc + subtle tilt + crisp scale) ── */
        .pp-s-box-carrier {
          --rx: -46px;
          --ry: -64px;
          --rs: 0.44;
          position: absolute;
          left: 50%;
          bottom: 22px;
          width: 134px;
          height: 98px;
          animation: ppSmoothBox 3800ms linear forwards;
        }
        @media (min-width: 640px) {
          .pp-s-box-carrier {
            --rx: -53px;
            --ry: -80px;
            --rs: 0.5;
          }
        }
        @keyframes ppSmoothBox {
          0%   { transform: translate(-50%, 0px) rotate(0deg) scale(1); opacity: 1; animation-timing-function: ease-in-out; }
          20%  { transform: translate(-50%, 3px) rotate(-1.5deg) scale(0.99); opacity: 1; animation-timing-function: ease-in-out; }
          36%  { transform: translate(-50%, 7px) rotate(0deg) scale(1.06, 0.93); opacity: 1; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
          49%  { transform: translate(calc(-50% - 18px), -96px) rotate(-14deg) scale(0.78); opacity: 1; animation-timing-function: linear; }
          60%  { transform: translate(calc(-50% - 42px), -136px) rotate(12deg) scale(0.62); opacity: 1; animation-timing-function: cubic-bezier(0.4, 0, 0.72, 0.35); }
          72%  { transform: translate(calc(-50% + var(--rx)), var(--ry)) rotate(0deg) scale(var(--rs)); opacity: 1; animation-timing-function: linear; }
          75%  { transform: translate(calc(-50% + var(--rx)), var(--ry)) rotate(0deg) scale(var(--rs)); opacity: 0; }
          100% { transform: translate(calc(-50% + var(--rx)), var(--ry)) rotate(0deg) scale(var(--rs)); opacity: 0; }
        }

        /* Ground shadow fading softly on liftoff */
        .pp-s-box-shadow {
          animation: ppSmoothShadow 3800ms ease-in-out forwards;
        }
        @keyframes ppSmoothShadow {
          0%, 35%   { transform: translateX(-50%) scaleX(1); opacity: 0.24; }
          52%       { transform: translateX(-62%) scaleX(0.45); opacity: 0.08; }
          66%, 100% { transform: translateX(-80%) scaleX(0.2); opacity: 0; }
        }

        /* Steam wisps while open */
        .pp-s-steam {
          animation: ppSmoothSteamVis 3800ms linear forwards;
        }
        @keyframes ppSmoothSteamVis {
          0%, 26%   { opacity: 1; }
          36%, 100% { opacity: 0; }
        }
        @keyframes ppSmoothSteamRise {
          0%   { transform: translateY(0) scale(0.8); opacity: 0; }
          40%  { opacity: 0.65; }
          100% { transform: translateY(-24px) scale(1.25); opacity: 0; }
        }
        .pp-s-steam-1 { animation: ppSmoothSteamRise 1050ms ease-out infinite; }
        .pp-s-steam-2 { animation: ppSmoothSteamRise 1050ms ease-out 360ms infinite; }

        /* ── 6. EXACT 3D DELIVERY BOY & SCOOTER (lightweight 2D motion, nonstop!) ── */
        .pp-s-rider {
          position: absolute;
          bottom: 6px;
          left: 50%;
          width: 340px;
          aspect-ratio: 3 / 2;
          pointer-events: none;
          animation: ppSmoothRider 3800ms linear forwards;
        }
        @media (min-width: 640px) {
          .pp-s-rider { width: 384px; }
        }
        @keyframes ppSmoothRider {
          0%, 34%  { transform: translate(calc(-50% - 380px), 0px) rotate(0deg); opacity: 0; animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); }
          38%      { opacity: 1; }
          60%      { transform: translate(calc(-50% + 8px), 0px) rotate(1.4deg); opacity: 1; animation-timing-function: ease-out; }
          66%, 71% { transform: translate(-50%, 0px) rotate(0deg); opacity: 1; }
          73%      { transform: translate(-50%, 3px) scale(1.025, 0.965); opacity: 1; animation-timing-function: ease-out; }
          77%      { transform: translate(calc(-50% - 10px), 0px) scale(1) rotate(-2.5deg); opacity: 1; animation-timing-function: cubic-bezier(0.55, 0.05, 0.85, 0.25); }
          100%     { transform: translate(calc(-50% + 480px), 0px) rotate(-5deg); opacity: 0; }
        }

        /* Seamless crossfade at exact 72% touch-down */
        .pp-s-rider-empty {
          animation: ppSmoothEmptyOp 3800ms linear forwards;
        }
        .pp-s-rider-logo {
          animation: ppSmoothLogoOp 3800ms linear forwards;
        }
        @keyframes ppSmoothEmptyOp {
          0%, 71%   { opacity: 1; }
          73%, 100% { opacity: 0; }
        }
        @keyframes ppSmoothLogoOp {
          0%, 71%   { opacity: 0; }
          73%, 100% { opacity: 1; }
        }

        /* Impact ring right on rear rack at 72% */
        .pp-s-impact {
          animation: ppSmoothImpact 3800ms ease-out forwards;
        }
        @keyframes ppSmoothImpact {
          0%, 71%   { transform: translate(-50%, -50%) scale(0.35); opacity: 0; }
          73%       { transform: translate(-50%, -50%) scale(0.6); opacity: 0.9; }
          84%, 100% { transform: translate(-50%, -50%) scale(2.0); opacity: 0; }
        }

        /* Speed streaks during exit zoom */
        .pp-s-streaks {
          animation: ppSmoothStreaks 3800ms linear forwards;
        }
        @keyframes ppSmoothStreaks {
          0%, 75%  { opacity: 0; }
          80%, 96% { opacity: 1; }
          100%     { opacity: 0; }
        }
        @keyframes ppSmoothStreakMove {
          0%   { transform: translateX(48px); opacity: 0; }
          35%  { opacity: 0.8; }
          100% { transform: translateX(-240px); opacity: 0; }
        }
        .pp-s-streak-1 { animation: ppSmoothStreakMove 340ms linear infinite; }
        .pp-s-streak-2 { animation: ppSmoothStreakMove 300ms linear 90ms infinite; }

        /* Smooth continuous progress bar */
        .pp-s-progress {
          transform-origin: left center;
          animation: ppSmoothProgress 3800ms linear forwards;
        }
        @keyframes ppSmoothProgress {
          0%   { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
      `}</style>

      {/* ── CLEAN CINEMA STAGE (no heavy GPU filters) ──────────────── */}
      <div className="relative w-full h-[242px] sm:h-[276px] overflow-hidden rounded-3xl bg-gradient-to-b from-[#FFF9F2] via-[#FFF3E6] to-[#FCE6CE] dark:from-stone-900 dark:via-stone-900 dark:to-stone-800 border border-orange-200/70 dark:border-stone-700/80 shadow-inner mb-3.5">
        {/* Far Sky Clouds */}
        <div className="pp-s-cloud-far pointer-events-none absolute inset-0 z-0">
          <div className="absolute top-6 left-8 w-16 h-5 rounded-full bg-white/80 dark:bg-stone-700/35" />
          <div className="absolute top-9 right-4 w-20 h-6 rounded-full bg-white/75 dark:bg-stone-700/30" />
        </div>

        {/* Near Clouds */}
        <div className="pp-s-cloud-near pointer-events-none absolute inset-0 z-0">
          <div className="absolute top-14 left-[50%] w-24 h-7 rounded-full bg-orange-200/45 dark:bg-stone-700/30" />
          <div className="absolute bottom-[36px] left-[-8%] right-[-40%] h-9 rounded-t-full bg-orange-200/25 dark:bg-stone-800/40" />
        </div>

        {/* ── CAMERA LAYER ──────────────────────────────────────────── */}
        <div className="relative z-10 w-full h-full pp-s-camera">
          {/* Clean Ground Road Strip */}
          <div className="pointer-events-none absolute inset-x-[-20%] bottom-[12px] h-[22px] bg-gradient-to-b from-orange-200/20 to-orange-300/30 border-t border-orange-300/35 overflow-hidden">
            <div className="pp-s-road-dashes absolute top-[9px] inset-x-0 h-[3px]" />
          </div>

          {/* Warm Steam Wisps */}
          <div className="pp-s-steam pointer-events-none absolute bottom-[126px] left-1/2 -translate-x-1/2 z-20 flex gap-4">
            <span className="w-2 h-6 rounded-full bg-white/85 pp-s-steam-1" />
            <span className="w-1.5 h-5 rounded-full bg-orange-200/85 pp-s-steam-2" />
          </div>

          {/* Food Drops */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[180px] z-30">
            {previewItems.map((item, idx) => (
              <FoodDropChip
                key={`${item?._id || item?.name || "dish"}-${idx}`}
                item={item}
                index={idx}
                total={previewItems.length}
              />
            ))}
          </div>

          {/* Soft Contact Shadow (no blur filter thrashing) */}
          <div className="pp-s-box-shadow pointer-events-none absolute bottom-[16px] left-1/2 w-[112px] h-3.5 rounded-full bg-stone-900/20 z-10" />

          {/* Tactile 3D-Look Box */}
          <div className="pp-s-box-carrier z-30">
            <DeliveryBox3DLook />
          </div>

          {/* Impact Ring on Rear Rack */}
          <div className="pp-s-impact pointer-events-none absolute left-[calc(50%-55px)] sm:left-[calc(50%-62px)] bottom-[114px] sm:bottom-[130px] w-14 h-14 rounded-full border-2 border-[#f97316]/80 bg-orange-300/25 z-30" />

          {/* Speed Streaks */}
          <div className="pp-s-streaks pointer-events-none absolute inset-0 z-30 overflow-hidden">
            <div className="pp-s-streak-1 absolute top-[46%] left-[38%] w-24 h-[3px] rounded-full bg-gradient-to-r from-transparent to-[#f97316]/75" />
            <div className="pp-s-streak-2 absolute top-[58%] left-[44%] w-28 h-[2.5px] rounded-full bg-gradient-to-r from-transparent to-amber-400/75" />
            <div className="pp-s-streak-1 absolute top-[69%] left-[32%] w-16 h-[2px] rounded-full bg-gradient-to-r from-transparent to-[#f97316]/55" />
          </div>

          {/* EXACT 3D Delivery Boy & Orange Scooter */}
          <div className="pp-s-rider z-20">
            <img
              src={RIDER_EMPTY_SRC}
              alt="Pet Protocols delivery rider on scooter"
              className="pp-s-rider-empty absolute inset-0 w-full h-full object-contain select-none"
              draggable={false}
            />
            <img
              src={RIDER_LOGO_SRC}
              alt=""
              aria-hidden="true"
              className="pp-s-rider-logo absolute inset-0 w-full h-full object-contain select-none"
              draggable={false}
            />
          </div>
        </div>

        {/* Skip Button */}
        <button
          type="button"
          onClick={onSkip}
          className="absolute top-2.5 right-3 z-50 text-[10px] font-bold text-stone-500/80 hover:text-[#f97316] bg-white/85 dark:bg-stone-900/80 transition px-2.5 py-1 rounded-full cursor-pointer shadow-xs"
        >
          Skip →
        </button>

        {/* Bottom Progress Line */}
        <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[3px] bg-orange-200/40 dark:bg-stone-700/60 z-50">
          <div className="pp-s-progress h-full w-full bg-gradient-to-r from-[#f97316] to-amber-400" />
        </div>
      </div>

      {/* Live Shot Status Text */}
      <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-[#f97316]">
        <span className="w-2 h-2 rounded-full bg-[#f97316] animate-pulse" />
        <span>{caption}</span>
      </div>
    </div>
  );
}

/**
 * Tiny replay trigger button displayed subtly in the card corner after animation completes.
 */
export function ReplayAnimationButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Replay order animation"
      aria-label="Replay order confirmation animation"
      className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-stone-100 dark:bg-stone-800 hover:bg-orange-50 dark:hover:bg-stone-700 text-stone-400 hover:text-[#f97316] border border-stone-200/80 dark:border-stone-700 flex items-center justify-center transition cursor-pointer active:scale-95"
    >
      <RotateCcw size={14} />
    </button>
  );
}
