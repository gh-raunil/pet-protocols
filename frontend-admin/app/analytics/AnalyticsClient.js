"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  RefreshCw,
  Award,
  Sparkles,
  Layers,
  AlertCircle,
} from "lucide-react";
import FeatureGuard from "@/components/auth/FeatureGuard";

const SCOPE_OPTIONS = [
  { id: "today", label: "Today" },
  { id: "24h", label: "24h" },
  { id: "7d", label: "7d" },
  { id: "30d", label: "30d" },
  { id: "all", label: "All-Time" },
];

function formatDeltaBadge(value, suffix = "%") {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const sign = value > 0 ? "+" : "";
  return {
    text: `${sign}${value}${suffix}`,
    positive: value >= 0,
  };
}

export default function AnalyticsClient() {
  const { status } = useSession();
  const router = useRouter();

  const [scope, setScope] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/analytics");
    }
  }, [status, router]);

  const loadAnalytics = useCallback(
    async (selectedScope = scope) => {
      if (status !== "authenticated") return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        setLoading(true);
        setError("");
        const res = await fetch(
          `/api/restaurant/stats?range=${encodeURIComponent(selectedScope)}`,
          {
            signal: controller.signal,
            cache: "no-store",
          }
        );

        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error(`Unexpected response from server (${res.status})`);
        }

        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(
            data?.message || data?.error || `Failed to load analytics (${res.status})`
          );
        }

        setStats(data.stats || {});
      } catch (err) {
        if (err?.name === "AbortError") return;
        console.error("Analytics fetch error:", err);
        setError(err?.message || "Unable to load analytics right now. Please try again.");
        setStats(null);
      } finally {
        if (abortControllerRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [status, scope]
  );

  useEffect(() => {
    if (status === "authenticated") {
      loadAnalytics(scope);
    }
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [status, scope, loadAnalytics]);

  const hasStats = stats !== null && !error;

  const rawRevenue =
    typeof stats?.rangeRevenue === "number"
      ? stats.rangeRevenue
      : scope === "today"
        ? stats?.todayRevenue
        : stats?.totalRevenue;
  const rawOrders =
    typeof stats?.rangeOrders === "number"
      ? stats.rangeOrders
      : scope === "today"
        ? stats?.todayOrders
        : stats?.totalOrders;
  const rawDelivered =
    typeof stats?.rangeDeliveredOrders === "number"
      ? stats.rangeDeliveredOrders
      : scope === "today"
        ? stats?.todayDeliveredOrders
        : stats?.deliveredOrders;

  const totalRevenue = typeof rawRevenue === "number" ? rawRevenue : null;
  const totalOrders = typeof rawOrders === "number" ? rawOrders : null;
  const avgOrderValue =
    totalRevenue !== null && totalOrders !== null && totalOrders > 0
      ? Math.round(totalRevenue / totalOrders)
      : null;

  const deliveredCount = typeof rawDelivered === "number" ? rawDelivered : null;
  const fulfillmentRate =
    deliveredCount !== null && totalOrders !== null && totalOrders > 0
      ? Math.round((deliveredCount / totalOrders) * 100)
      : null;

  const comparison = stats?.comparison || null;
  const revenueDelta = formatDeltaBadge(comparison?.revenueChange, "%");
  const ordersDelta = formatDeltaBadge(comparison?.ordersChange, "%");
  const aovDelta = formatDeltaBadge(comparison?.aovChange, "%");
  const fulfillmentDelta = formatDeltaBadge(comparison?.fulfillmentChange, " pts");

  const topItems = Array.isArray(stats?.topItems) ? stats.topItems : [];
  const peakHours = Array.isArray(stats?.peakHours) ? stats.peakHours : [];

  const scopeLabelMap = {
    today: stats?.selectedDate ? `Today (${stats.selectedDate})` : "Today",
    "24h": "Last 24 Hours",
    "7d": "Last 7 Days",
    "30d": "Last 30 Days",
    all: "All-Time",
  };
  const scopeLabel = scopeLabelMap[scope] || "All-Time";

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
        <div className="min-h-[50vh] flex items-center justify-center text-sm text-stone-600 dark:text-stone-400">
          {status === "loading" ? "Checking session..." : "Redirecting to login..."}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 font-jakarta">
      <FeatureGuard featureKey="analytics" featureName="Advanced Analytics">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200/80 dark:border-white/10 pb-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 px-2.5 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20">
                Business Intelligence
              </span>
              <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 truncate max-w-full">
                Scope: {scopeLabel}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white mt-1">
              Advanced <span className="text-orange-500">Analytics</span>
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-1">
              Revenue summary, order volume, and performance breakdowns from restaurant stats.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadAnalytics(scope)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-white/5 border border-stone-200/90 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white text-xs font-semibold shadow-xs transition cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RefreshCw size={13} className={loading ? "animate-spin text-orange-500" : ""} />
              <span>Refresh</span>
            </button>

            <div
              className="flex flex-wrap rounded-xl bg-stone-100 dark:bg-white/5 p-1 border border-stone-200/80 dark:border-white/10 text-xs font-semibold"
              role="group"
              aria-label="Analytics scope"
            >
              {SCOPE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setScope(option.id)}
                  aria-pressed={scope === option.id}
                  className={`px-3 py-1 rounded-lg uppercase tracking-wider text-[11px] transition cursor-pointer ${
                    scope === option.id
                      ? "bg-orange-500 text-white font-bold shadow-xs"
                      : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
              <div className="min-w-0">
                <p className="text-sm font-bold">Failed to load analytics</p>
                <p className="text-xs text-red-700 dark:text-red-300/90 mt-0.5 break-words">
                  {error}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => loadAnalytics(scope)}
              disabled={loading}
              className="shrink-0 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Retry
            </button>
          </div>
        )}

        {/* Scope Notice */}
        <p className="text-xs text-stone-600 dark:text-stone-400">
          Showing live <span className="font-semibold text-stone-900 dark:text-white">{scopeLabel}</span> totals from{" "}
          <code className="text-[11px] font-mono bg-stone-100 dark:bg-white/5 px-1.5 py-0.5 rounded">
            /api/restaurant/stats?range={scope}
          </code>
          {comparison?.label ? ` • Comparisons shown ${comparison.label} (IST).` : " • All timestamps calculated in IST."}
        </p>

        {/* Metric Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/95 dark:bg-surface-primary/90 backdrop-blur-md border border-stone-200/90 dark:border-white/10 rounded-2xl p-5 shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-2 text-stone-600 dark:text-stone-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider truncate">
                Gross Revenue
              </span>
              <div className="w-8 h-8 shrink-0 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                <IndianRupee size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2 min-w-0">
              <div className="text-2xl font-black text-stone-900 dark:text-white truncate">
                {loading && !hasStats
                  ? "..."
                  : totalRevenue !== null
                    ? `₹${totalRevenue.toLocaleString("en-IN")}`
                    : "—"}
              </div>
              {revenueDelta && (
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    revenueDelta.positive
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {revenueDelta.text}
                </span>
              )}
            </div>
            <div className="mt-2 text-xs text-stone-600 dark:text-stone-400 font-medium truncate">
              {scopeLabel} non-cancelled orders
            </div>
          </div>

          <div className="bg-white/95 dark:bg-surface-primary/90 backdrop-blur-md border border-stone-200/90 dark:border-white/10 rounded-2xl p-5 shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-2 text-stone-600 dark:text-stone-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider truncate">
                Total Volume
              </span>
              <div className="w-8 h-8 shrink-0 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <ShoppingBag size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2 min-w-0">
              <div className="text-2xl font-black text-stone-900 dark:text-white truncate">
                {loading && !hasStats
                  ? "..."
                  : totalOrders !== null
                    ? `${totalOrders.toLocaleString("en-IN")} ${totalOrders === 1 ? "Order" : "Orders"}`
                    : "—"}
              </div>
              {ordersDelta && (
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    ordersDelta.positive
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {ordersDelta.text}
                </span>
              )}
            </div>
            <div className="mt-2 text-xs text-stone-600 dark:text-stone-400 font-medium truncate">
              {scopeLabel} order count
            </div>
          </div>

          <div className="bg-white/95 dark:bg-surface-primary/90 backdrop-blur-md border border-stone-200/90 dark:border-white/10 rounded-2xl p-5 shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-2 text-stone-600 dark:text-stone-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider truncate">
                Average Ticket
              </span>
              <div className="w-8 h-8 shrink-0 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Layers size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2 min-w-0">
              <div className="text-2xl font-black text-stone-900 dark:text-white truncate">
                {loading && !hasStats
                  ? "..."
                  : avgOrderValue !== null
                    ? `₹${avgOrderValue.toLocaleString("en-IN")}`
                    : "—"}
              </div>
              {aovDelta && (
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    aovDelta.positive
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {aovDelta.text}
                </span>
              )}
            </div>
            <div className="mt-2 text-xs text-stone-600 dark:text-stone-400 font-medium truncate">
              {totalOrders === 0 ? "No orders in this scope yet" : "Revenue divided by orders"}
            </div>
          </div>

          <div className="bg-white/95 dark:bg-surface-primary/90 backdrop-blur-md border border-stone-200/90 dark:border-white/10 rounded-2xl p-5 shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-2 text-stone-600 dark:text-stone-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider truncate">
                Fulfillment Rate
              </span>
              <div className="w-8 h-8 shrink-0 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Award size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2 min-w-0">
              <div className="text-2xl font-black text-stone-900 dark:text-white truncate">
                {loading && !hasStats
                  ? "..."
                  : fulfillmentRate !== null
                    ? `${fulfillmentRate}%`
                    : "—"}
              </div>
              {fulfillmentDelta && (
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    fulfillmentDelta.positive
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {fulfillmentDelta.text}
                </span>
              )}
            </div>
            <div className="mt-2 text-xs text-stone-600 dark:text-stone-400 font-medium truncate">
              {deliveredCount !== null
                ? `${deliveredCount.toLocaleString("en-IN")} delivered`
                : "Unavailable from stats API"}
            </div>
          </div>
        </div>

        {/* Breakdown Sections: Top Items & Peak Hours */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Items */}
          <div className="bg-white/95 dark:bg-surface-primary/90 backdrop-blur-md border border-stone-200/90 dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base text-stone-900 dark:text-white flex items-center gap-2 min-w-0">
                <Sparkles size={16} className="text-orange-500 shrink-0" />
                <span className="truncate">Top Performing Menu Items</span>
              </h2>
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 shrink-0">
                By sales volume
              </span>
            </div>

            {topItems.length > 0 ? (
              <div className="space-y-3">
                {topItems.map((item, idx) => (
                  <div
                    key={item.id || item.name || idx}
                    className="p-3.5 rounded-xl bg-stone-50/80 dark:bg-white/5 border border-stone-200/60 dark:border-white/5 flex items-center justify-between gap-3 min-w-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 shrink-0 rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400 font-bold text-xs flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-stone-600 dark:text-stone-400 truncate">
                          {item.sales} units ordered
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs sm:text-sm font-black text-stone-900 dark:text-white">
                        ₹{Number(item.revenue || 0).toLocaleString("en-IN")}
                      </div>
                      {item.change ? (
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          {item.change}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-stone-200 dark:border-white/10 bg-stone-50/60 dark:bg-white/[0.02] p-6 text-center space-y-1">
                <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                  {loading && !hasStats ? "Loading top items..." : "No menu sales in this timeframe"}
                </p>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {loading && !hasStats
                    ? "Loading restaurant analytics..."
                    : `No non-cancelled item orders recorded for ${scopeLabel}.`}
                </p>
              </div>
            )}
          </div>

          {/* Peak Hours */}
          <div className="bg-white/95 dark:bg-surface-primary/90 backdrop-blur-md border border-stone-200/90 dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base text-stone-900 dark:text-white flex items-center gap-2 min-w-0">
                <Clock size={16} className="text-orange-500 shrink-0" />
                <span className="truncate">Peak Ordering Rush Hours</span>
              </h2>
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 shrink-0">
                Kitchen staffing load
              </span>
            </div>

            {peakHours.length > 0 ? (
              <div className="space-y-4 pt-1">
                {peakHours.map((slot, idx) => {
                  const clampedPercent = Math.max(0, Math.min(100, Number(slot.percent) || 0));
                  return (
                    <div key={slot.hour || idx} className="space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-xs min-w-0">
                        <span className="font-bold text-stone-900 dark:text-white truncate">
                          {slot.hour}
                        </span>
                        <span className="text-stone-600 dark:text-stone-400 font-medium shrink-0">
                          {slot.label ? `${slot.label} • ` : ""}
                          {slot.orders} orders
                        </span>
                      </div>
                      <div className="w-full bg-stone-100 dark:bg-white/10 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-amber-500 to-orange-500 h-2.5 w-full rounded-full origin-left transition-transform duration-500"
                          style={{ transform: `scaleX(${clampedPercent / 100})` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-stone-200 dark:border-white/10 bg-stone-50/60 dark:bg-white/[0.02] p-6 text-center space-y-1">
                <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                  {loading && !hasStats ? "Loading rush hours..." : "No hourly order data in this timeframe"}
                </p>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {loading && !hasStats
                    ? "Loading restaurant analytics..."
                    : `No non-cancelled orders recorded for ${scopeLabel}.`}
                </p>
              </div>
            )}
          </div>
        </div>
      </FeatureGuard>
    </div>
  );
}
