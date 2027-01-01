"use client";

import { useState, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import {
  UtensilsCrossed,
  ChefHat,
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  Radio,
  Truck,
  Layers,
} from "lucide-react";
import { useTheme } from "@/components/ui/ThemeProvider";
import LoginLampToggle, { LAMP_COLORS } from "@/components/ui/LoginLampToggle";
import LoginInteractiveEffects from "@/components/ui/LoginInteractiveEffects";
import { toast } from "react-hot-toast";

const PORTAL_PILLARS = [
  {
    icon: Radio,
    title: "Live Kitchen Queue",
    desc: "Real-time order tickets, chimes, and prep timing in sync.",
  },
  {
    icon: Truck,
    title: "Verified Dispatch",
    desc: "Live rider routing and doorstep handover OTP controls.",
  },
  {
    icon: Layers,
    title: "Every Station Connected",
    desc: "Admin, kitchen, cashier, inventory, and delivery under one hub.",
  },
];

export default function LoginClient({ defaultRole = "admin", callbackUrl = null }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme } = useTheme();
  const prefersReducedMotion = useReducedMotion();

  const safeCallbackUrl =
    callbackUrl &&
    callbackUrl.startsWith("/") &&
    !callbackUrl.startsWith("//") &&
    !callbackUrl.startsWith("/\\")
      ? callbackUrl
      : null;

  const initialIsStaff = defaultRole === "staff";

  const [isStaff, setIsStaff] = useState(initialIsStaff);
  // Null = follows active role automatically (Admin -> Amber, Staff -> Green). User can override!
  const [lampColorOverride, setLampColorOverride] = useState(null);
  const [lampPos, setLampPos] = useState({ xPct: 78, yPct: 22 });
  const [cursorMode, setCursorMode] = useState("default");

  const activeColorId = lampColorOverride || (isStaff ? "emerald" : "amber");
  const lampPalette = LAMP_COLORS[activeColorId] || LAMP_COLORS.amber;
  const isLampOn = theme !== "dark";
  const accentTextColor = isLampOn ? lampPalette.textLight || lampPalette.swatch : lampPalette.swatch;

  // Interactive card mouse-tilt (motion values = zero React re-renders!)
  const cardRef = useRef(null);
  const cardSheenRef = useRef(null);
  const mouseNormX = useMotionValue(0);
  const mouseNormY = useMotionValue(0);
  const smoothX = useSpring(mouseNormX, { stiffness: 180, damping: 20, mass: 0.5 });
  const smoothY = useSpring(mouseNormY, { stiffness: 180, damping: 20, mass: 0.5 });
  const tiltY = useTransform(smoothX, [-0.5, 0.5], [-4.5, 4.5]);
  const tiltX = useTransform(smoothY, [-0.5, 0.5], [4.5, -4.5]);

  // Form states for Admin
  const [adminData, setAdminData] = useState({ email: "", password: "" });
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");

  // Form states for Staff
  const [staffData, setStaffData] = useState({ email: "", password: "" });
  const [showStaffPass, setShowStaffPass] = useState(false);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState("");

  const handleLampMove = useCallback((coords) => {
    setLampPos({ xPct: coords.xPct, yPct: coords.yPct });
  }, []);

  const handleCardPointerMove = (e) => {
    if (!cardRef.current || prefersReducedMotion || e.pointerType === "touch") return;
    const rect = cardRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    mouseNormX.set(relX / rect.width - 0.5);
    mouseNormY.set(relY / rect.height - 0.5);

    if (cardSheenRef.current) {
      cardSheenRef.current.style.setProperty("--cx", `${relX}px`);
      cardSheenRef.current.style.setProperty("--cy", `${relY}px`);
      cardSheenRef.current.style.opacity = "1";
    }
  };

  const handleCardPointerLeave = () => {
    mouseNormX.set(0);
    mouseNormY.set(0);
    if (cardSheenRef.current) {
      cardSheenRef.current.style.opacity = "0";
    }
    setCursorMode("default");
  };

  function handleRoleSwitch(targetStaff) {
    if (targetStaff === isStaff) return;
    setIsStaff(targetStaff);
    setAdminError("");
    setStaffError("");
    const params = new URLSearchParams();
    const stayOnStaffRoute = targetStaff && pathname === "/login/staff";
    if (targetStaff && !stayOnStaffRoute) {
      params.set("role", "staff");
    }
    if (safeCallbackUrl) {
      params.set("callbackUrl", safeCallbackUrl);
    }
    const basePath = stayOnStaffRoute ? "/login/staff" : "/login";
    const query = params.toString();
    router.replace(query ? `${basePath}?${query}` : basePath, { scroll: false });
  }

  async function handleAdminSubmit(e) {
    e.preventDefault();
    try {
      setAdminLoading(true);
      setAdminError("");

      const result = await signIn("credentials", {
        email: adminData.email,
        password: adminData.password,
        loginType: "admin",
        redirect: false,
      });

      if (result?.error) {
        setAdminError(result.error);
        toast.error(result.error);
        return;
      }

      router.push(safeCallbackUrl || "/dashboard");
    } catch (err) {
      console.error(err);
      const errorMsg =
        err?.message && !err.message.includes("is not valid JSON")
          ? err.message
          : "Invalid email or password, or temporary connection issue.";
      setAdminError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setAdminLoading(false);
    }
  }

  async function handleStaffSubmit(e) {
    e.preventDefault();
    try {
      setStaffLoading(true);
      setStaffError("");

      const result = await signIn("credentials", {
        email: staffData.email,
        password: staffData.password,
        loginType: "staff",
        redirect: false,
      });

      if (result?.error) {
        setStaffError(result.error);
        toast.error(result.error);
        return;
      }

      router.push(safeCallbackUrl || "/");
    } catch (err) {
      console.error(err);
      const errorMsg =
        err?.message && !err.message.includes("is not valid JSON")
          ? err.message
          : "Invalid email or password, or temporary connection issue.";
      setStaffError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setStaffLoading(false);
    }
  }

  return (
    <main className="w-full min-h-screen relative flex flex-col justify-between overflow-x-clip bg-[var(--bg-main)] text-stone-900 dark:text-white font-jakarta transition-colors duration-500 selection:bg-orange-500/20 selection:text-orange-600">
      {/* ── FULL-VIEWPORT LAMP ILLUMINATION BACKDROP (follows dragged lamp live!) ── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-20" aria-hidden="true">
        {/* Subtle base architectural dot matrix */}
        <div
          className="absolute inset-0 opacity-[0.42] dark:opacity-[0.22] transition-opacity duration-500"
          style={{
            backgroundImage: isLampOn
              ? "radial-gradient(rgba(120,113,108,0.22) 1px, transparent 1px)"
              : "radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        {/* Dynamic room wash anchored to live lamp coordinates */}
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: isLampOn
              ? `radial-gradient(920px circle at ${lampPos.xPct}% ${lampPos.yPct}%, ${lampPalette.roomWash} 0%, ${lampPalette.roomSecondary} 36%, rgba(255,255,255,0) 76%)`
              : `radial-gradient(640px circle at ${lampPos.xPct}% ${lampPos.yPct}%, ${lampPalette.darkWash} 0%, rgba(7,9,14,0) 70%)`,
          }}
        />
        {/* Soft vignette framing the studio edges */}
        <div
          className="absolute inset-0 opacity-0 dark:opacity-100 transition-opacity duration-500"
          style={{
            background: "radial-gradient(1200px circle at 50% 45%, rgba(7,9,14,0) 35%, rgba(3,5,10,0.65) 100%)",
          }}
        />
      </div>

      {/* Mouse spotlight, illuminated dot grid & soft trailing cursor ring */}
      <LoginInteractiveEffects
        colorId={activeColorId}
        isLampOn={isLampOn}
        cursorMode={cursorMode}
      />

      {/* Interactive Draggable Pendant Lamp (Pull cord ONLY toggles Light/Dark!) */}
      <LoginLampToggle
        colorId={activeColorId}
        onLampMove={handleLampMove}
        onCursorStateChange={setCursorMode}
      />

      {/* ── TOP MINIMAL STUDIO BAR (Light pill sits on left next to brand so right ceiling stays 100% clear for lamp cable!) ── */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-5 pb-2 flex items-center justify-start gap-4">
        <Link
          href="/"
          onMouseEnter={() => setCursorMode("interactive")}
          onMouseLeave={() => setCursorMode("default")}
          className="inline-flex items-center gap-2.5 group shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-stone-950"
        >
          <span
            className="w-8 h-8 rounded-xl border flex items-center justify-center shadow-xs transition-colors"
            style={{
              backgroundColor: `${lampPalette.swatch}1a`,
              borderColor: `${lampPalette.swatch}40`,
              color: accentTextColor,
            }}
          >
            <UtensilsCrossed size={16} />
          </span>
          <span className="text-sm font-black tracking-tight text-stone-900 dark:text-white">
            पेट <span style={{ color: accentTextColor }}>Protocols</span>
          </span>
        </Link>

        {/* Minimal Lamp Tint Presets (visible on mobile & desktop, completely clear of right-side lamp cable!) */}
        <div
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 shadow-xs"
          role="group"
          aria-label="Lamp light color"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Light
          </span>
          {Object.values(LAMP_COLORS).map((c) => {
            const active = activeColorId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setLampColorOverride(c.id)}
                onMouseEnter={() => setCursorMode("interactive")}
                onMouseLeave={() => setCursorMode("default")}
                title={`${c.label} light`}
                aria-label={`Set lamp light to ${c.label}`}
                aria-pressed={active}
                className={`w-4 h-4 rounded-full transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-orange-500 ${
                  active ? "scale-115 ring-2 ring-offset-1 ring-stone-400 dark:ring-white/70 dark:ring-offset-stone-950" : "opacity-70 hover:opacity-100 hover:scale-105"
                }`}
                style={{ backgroundColor: c.swatch }}
              />
            );
          })}
        </div>
      </header>

      {/* ── MAIN BALANCED STUDIO LAYOUT (lg:pr-24 keeps right space generous for the hanging lamp!) ── */}
      <div className="relative z-20 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-40 md:pt-8 lg:pr-28 pb-10 flex flex-col lg:flex-row items-center justify-center gap-10 lg:gap-14">
        {/* Left Editorial Brand Column (Desktop lg+ — fills empty space with calm authority) */}
        <section className="hidden lg:flex flex-col max-w-md space-y-7">
          <div className="inline-flex items-center gap-2 w-fit px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 text-xs font-semibold text-stone-700 dark:text-stone-300 shadow-xs">
            <span
              className="w-2 h-2 rounded-full transition-colors duration-300"
              style={{
                backgroundColor: lampPalette.swatch,
                boxShadow: `0 0 8px ${lampPalette.swatch}`,
              }}
            />
            <span>Partner Kitchen Portal</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-4xl xl:text-[42px] font-black tracking-tight leading-[1.1] text-stone-900 dark:text-white">
              Run every station from one calm{" "}
              <span
                className="transition-colors duration-500"
                style={{ color: accentTextColor }}
              >
                command center.
              </span>
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              Sign in to manage live kitchen tickets, menu availability, billing, and verified doorstep dispatch.
            </p>
          </div>

          <div className="space-y-3.5 pt-1">
            {PORTAL_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  onMouseEnter={() => setCursorMode("interactive")}
                  onMouseLeave={() => setCursorMode("default")}
                  className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/65 dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.07] hover:border-stone-300 dark:hover:border-white/15 transition-colors"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${lampPalette.swatch}14`,
                      borderColor: `${lampPalette.swatch}33`,
                      color: accentTextColor,
                    }}
                  >
                    <Icon size={17} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-stone-900 dark:text-white">
                      {item.title}
                    </div>
                    <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5 leading-relaxed">
                      {item.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right / Center Interactive Mouse-Tilting Login Card */}
        <div className="w-full max-w-[430px] [perspective:1100px]">
          <motion.div
            ref={cardRef}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
            onPointerCancel={handleCardPointerLeave}
            style={
              prefersReducedMotion
                ? undefined
                : { rotateX: tiltX, rotateY: tiltY, transformStyle: "flat" }
            }
            className="relative w-full bg-white/92 dark:bg-[#0d1018]/92 border border-stone-200/90 dark:border-white/10 rounded-3xl p-5 sm:p-7 shadow-2xl shadow-stone-300/45 dark:shadow-black/50 overflow-hidden transition-colors duration-500"
          >
            {/* Dynamic card mouse-hover sheen */}
            <div
              ref={cardSheenRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
              style={{
                background: isLampOn
                  ? `radial-gradient(280px circle at var(--cx, 50%) var(--cy, 50%), ${lampPalette.roomSecondary}, transparent 70%)`
                  : `radial-gradient(260px circle at var(--cx, 50%) var(--cy, 50%), ${lampPalette.darkWash}, transparent 70%)`,
              }}
            />

            {/* Directional edge glow facing lamp */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-3xl transition-all duration-500"
              style={{
                boxShadow: isLampOn
                  ? `inset 0 1px 0 ${lampPalette.swatch}40`
                  : `inset 0 1px 0 ${lampPalette.swatch}33`,
              }}
            />

            {/* Segmented Role Switcher with Smooth Sliding Pill */}
            <div
              role="group"
              aria-label="Sign in role"
              className="relative z-10 mb-5 p-1 bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 rounded-2xl flex items-center"
            >
              <button
                type="button"
                aria-pressed={!isStaff}
                onClick={() => handleRoleSwitch(false)}
                onMouseEnter={() => setCursorMode("interactive")}
                onMouseLeave={() => setCursorMode("default")}
                className={`relative w-1/2 min-h-[44px] py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  !isStaff
                    ? "text-stone-900 dark:text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200"
                }`}
              >
                {!isStaff && (
                  <motion.span
                    layoutId="loginRolePill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-white dark:bg-[#1a1f2e] shadow-xs border border-stone-200/70 dark:border-white/10"
                  />
                )}
                <ShieldCheck size={16} className="relative z-10 text-orange-600 dark:text-orange-500 shrink-0" />
                <span className="relative z-10">Admin Login</span>
              </button>

              <button
                type="button"
                aria-pressed={isStaff}
                onClick={() => handleRoleSwitch(true)}
                onMouseEnter={() => setCursorMode("interactive")}
                onMouseLeave={() => setCursorMode("default")}
                className={`relative w-1/2 min-h-[44px] py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  isStaff
                    ? "text-stone-900 dark:text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200"
                }`}
              >
                {isStaff && (
                  <motion.span
                    layoutId="loginRolePill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-white dark:bg-[#1a1f2e] shadow-xs border border-stone-200/70 dark:border-white/10"
                  />
                )}
                <ChefHat size={16} className="relative z-10 text-emerald-600 dark:text-emerald-500 shrink-0" />
                <span className="relative z-10">Staff Login</span>
              </button>
            </div>

            {/* Active Role Content (initial={false} keeps SSR text immediately visible at opacity: 1!) */}
            <AnimatePresence mode="wait" initial={false}>
              {!isStaff ? (
                <motion.div
                  key="admin-form"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: 12 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10"
                >
                  <div className="text-center mb-5">
                    <div className="w-13 h-13 mx-auto mb-2.5 rounded-2xl bg-orange-500/10 dark:bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-500 shadow-xs">
                      <UtensilsCrossed size={24} />
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF7ED] dark:bg-orange-500/10 text-[#C2410C] dark:text-orange-400 border border-orange-200/80 dark:border-orange-500/20 mb-1.5">
                      <span>पेट Protocols • Kitchen Management</span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
                      Restaurant <span className="text-orange-600 dark:text-orange-500">Dashboard</span>
                    </h1>
                    <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                      Manage your kitchen orders, menu items, and operating settings.
                    </p>
                  </div>

                  <form onSubmit={handleAdminSubmit} className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="admin-email"
                        className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5"
                      >
                        Manager Email Address
                      </label>
                      <div
                        onMouseEnter={() => setCursorMode("input")}
                        onMouseLeave={() => setCursorMode("default")}
                        className="group flex items-center min-h-[46px] bg-stone-50/90 dark:bg-[#141824] border border-stone-300/80 dark:border-white/10 rounded-2xl px-3.5 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/25 transition shadow-xs"
                      >
                        <Mail className="text-stone-400 group-focus-within:text-orange-500 dark:text-stone-500 w-4 h-4 mr-2.5 shrink-0 transition-colors" />
                        <input
                          id="admin-email"
                          name="email"
                          type="email"
                          autoComplete="username"
                          placeholder="e.g. manager@yourkitchen.com"
                          value={adminData.email}
                          onChange={(e) => {
                            setAdminData({ ...adminData, email: e.target.value });
                            setAdminError("");
                          }}
                          required
                          className="w-full bg-transparent text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 text-sm outline-none border-0 py-2.5"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-password"
                        className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5"
                      >
                        Password
                      </label>
                      <div
                        onMouseEnter={() => setCursorMode("input")}
                        onMouseLeave={() => setCursorMode("default")}
                        className="group flex items-center min-h-[46px] bg-stone-50/90 dark:bg-[#141824] border border-stone-300/80 dark:border-white/10 rounded-2xl px-3.5 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/25 transition shadow-xs"
                      >
                        <Lock className="text-stone-400 group-focus-within:text-orange-500 dark:text-stone-500 w-4 h-4 mr-2.5 shrink-0 transition-colors" />
                        <input
                          id="admin-password"
                          name="password"
                          type={showAdminPass ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="••••••••"
                          value={adminData.password}
                          onChange={(e) => {
                            setAdminData({ ...adminData, password: e.target.value });
                            setAdminError("");
                          }}
                          required
                          className="w-full bg-transparent text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 text-sm outline-none border-0 py-2.5"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminPass(!showAdminPass)}
                          onMouseEnter={() => setCursorMode("interactive")}
                          onMouseLeave={() => setCursorMode("input")}
                          aria-label={showAdminPass ? "Hide password" : "Show password"}
                          aria-pressed={showAdminPass}
                          className="min-w-[40px] min-h-[40px] -mr-1.5 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-white transition flex items-center justify-center cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                        >
                          {showAdminPass ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>

                    {adminError && (
                      <div
                        role="alert"
                        className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                      >
                        {adminError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={adminLoading}
                      onMouseEnter={() => setCursorMode("interactive")}
                      onMouseLeave={() => setCursorMode("default")}
                      className="w-full min-h-[48px] bg-orange-600 hover:bg-orange-700 dark:bg-orange-500 dark:hover:bg-orange-600 disabled:opacity-60 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-md shadow-orange-500/25 text-sm active:scale-[0.98] cursor-pointer mt-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0d1018]"
                    >
                      {adminLoading ? "Signing in..." : "Sign In to Kitchen"}
                      {!adminLoading && <ArrowRight size={16} />}
                    </button>
                  </form>
                </motion.div>
              ) : (
                <motion.div
                  key="staff-form"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -12 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10"
                >
                  <div className="text-center mb-5">
                    <div className="w-13 h-13 mx-auto mb-2.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-xs">
                      <ChefHat size={24} />
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/20 mb-1.5">
                      <span>पेट Protocols • Staff Station</span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
                      Staff <span className="text-emerald-700 dark:text-emerald-400">Portal</span>
                    </h1>
                    <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                      Access your assigned kitchen tickets, delivery queues, or cashier desk.
                    </p>
                  </div>

                  <form onSubmit={handleStaffSubmit} className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="staff-email"
                        className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5"
                      >
                        Staff Email Address
                      </label>
                      <div
                        onMouseEnter={() => setCursorMode("input")}
                        onMouseLeave={() => setCursorMode("default")}
                        className="group flex items-center min-h-[46px] bg-stone-50/90 dark:bg-[#141824] border border-stone-300/80 dark:border-white/10 rounded-2xl px-3.5 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/25 transition shadow-xs"
                      >
                        <Mail className="text-stone-400 group-focus-within:text-emerald-500 dark:text-stone-500 w-4 h-4 mr-2.5 shrink-0 transition-colors" />
                        <input
                          id="staff-email"
                          name="email"
                          type="email"
                          autoComplete="username"
                          placeholder="e.g. staff@yourkitchen.com"
                          value={staffData.email}
                          onChange={(e) => {
                            setStaffData({ ...staffData, email: e.target.value });
                            setStaffError("");
                          }}
                          required
                          className="w-full bg-transparent text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 text-sm outline-none border-0 py-2.5"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="staff-password"
                        className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5"
                      >
                        Password
                      </label>
                      <div
                        onMouseEnter={() => setCursorMode("input")}
                        onMouseLeave={() => setCursorMode("default")}
                        className="group flex items-center min-h-[46px] bg-stone-50/90 dark:bg-[#141824] border border-stone-300/80 dark:border-white/10 rounded-2xl px-3.5 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/25 transition shadow-xs"
                      >
                        <Lock className="text-stone-400 group-focus-within:text-emerald-500 dark:text-stone-500 w-4 h-4 mr-2.5 shrink-0 transition-colors" />
                        <input
                          id="staff-password"
                          name="password"
                          type={showStaffPass ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="••••••••"
                          value={staffData.password}
                          onChange={(e) => {
                            setStaffData({ ...staffData, password: e.target.value });
                            setStaffError("");
                          }}
                          required
                          className="w-full bg-transparent text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 text-sm outline-none border-0 py-2.5"
                        />
                        <button
                          type="button"
                          onClick={() => setShowStaffPass(!showStaffPass)}
                          onMouseEnter={() => setCursorMode("interactive")}
                          onMouseLeave={() => setCursorMode("input")}
                          aria-label={showStaffPass ? "Hide password" : "Show password"}
                          aria-pressed={showStaffPass}
                          className="min-w-[40px] min-h-[40px] -mr-1.5 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-white transition flex items-center justify-center cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                        >
                          {showStaffPass ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>

                    {staffError && (
                      <div
                        role="alert"
                        className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                      >
                        {staffError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={staffLoading}
                      onMouseEnter={() => setCursorMode("interactive")}
                      onMouseLeave={() => setCursorMode("default")}
                      className="w-full min-h-[48px] bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-md shadow-emerald-600/25 text-sm active:scale-[0.98] cursor-pointer mt-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0d1018]"
                    >
                      {staffLoading ? "Signing in..." : "Sign In to Staff Station"}
                      {!staffLoading && <ArrowRight size={16} />}
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Footer Link */}
            <div className="relative z-10 mt-5 pt-4 border-t border-stone-200/80 dark:border-white/10 text-center">
              <Link
                href="/"
                onMouseEnter={() => setCursorMode("interactive")}
                onMouseLeave={() => setCursorMode("default")}
                className="min-h-[44px] px-3 py-2 text-xs text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white inline-flex items-center justify-center gap-1.5 transition font-medium rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <ArrowLeft size={14} /> Back to पेट Protocols Partner Overview
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Subtle Bottom Hint Bar */}
      <footer className="relative z-20 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-5 flex items-center justify-center sm:justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400 text-center sm:text-left">
        <span>Pull the lamp wire down to switch between dark &amp; light themes</span>
      </footer>
    </main>
  );
}
