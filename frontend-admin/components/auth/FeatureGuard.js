"use client";

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import CustomSpinner from "../ui/CustomSpinner";
import { ShieldAlert, ArrowLeft, RefreshCw, AlertTriangle } from "lucide-react";

export default function FeatureGuard({ featureKey, featureName, children }) {
  const { data: session, status } = useSession();
  const [enabledFeatures, setEnabledFeatures] = useState(
    session?.user?.enabledFeatures !== undefined ? session.user.enabledFeatures : null
  );
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (session?.user?.enabledFeatures !== undefined) {
      setEnabledFeatures(session.user.enabledFeatures);
    }
  }, [session?.user?.enabledFeatures]);

  useEffect(() => {
    if (status === "unauthenticated") {
      setLoading(false);
      setFetchError(false);
      return;
    }
    if (status !== "authenticated") return;

    const controller = new AbortController();
    let isMounted = true;
    setLoading(true);
    setFetchError(false);

    fetch("/api/restaurant/settings", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Settings request failed (${res.status})`);
        }
        const data = await res.json();
        if (!isMounted) return;
        if (data?.success && Array.isArray(data.restaurant?.enabledFeatures)) {
          setEnabledFeatures(data.restaurant.enabledFeatures);
          setFetchError(false);
        } else {
          setFetchError(true);
        }
      })
      .catch((err) => {
        if (!isMounted || err?.name === "AbortError") return;
        setFetchError(true);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [status, retryToken]);

  const handleRetry = useCallback(() => {
    setRetryToken((prev) => prev + 1);
  }, []);

  if (status === "loading" || (loading && enabledFeatures === null)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center py-16">
        <CustomSpinner size="md" label={`Checking ${featureName || "Module"} Authorization...`} />
      </div>
    );
  }

  if (fetchError && enabledFeatures === null) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 sm:p-10 bg-white dark:bg-[#0d111a] border border-rose-200/90 dark:border-rose-500/20 rounded-3xl text-center shadow-xl space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-xs">
          <AlertTriangle size={32} />
        </div>

        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-bold text-[11px] uppercase tracking-wider border border-rose-200 dark:border-rose-800/50">
            Verification Unavailable
          </span>
          <h2 className="text-2xl font-black text-stone-900 dark:text-white mt-3">
            Could Not Verify {featureName || "Module"} Access
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-2 leading-relaxed">
            A temporary connection error prevented us from checking permissions for this module. Please retry.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRetry}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md transition inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>Retry Check</span>
          </button>
          <Link
            href="/dashboard"
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-stone-200 font-bold text-xs transition inline-flex items-center justify-center gap-2"
          >
            <ArrowLeft size={14} />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  const activeFeatures = enabledFeatures !== null ? enabledFeatures : (session?.user?.enabledFeatures || []);
  const isAllowed = Array.isArray(activeFeatures) && activeFeatures.includes(featureKey);

  if (!isAllowed) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 sm:p-10 bg-white dark:bg-[#0d111a] border border-amber-200/90 dark:border-amber-500/20 rounded-3xl text-center shadow-xl space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto text-2xl shadow-xs">
          <ShieldAlert size={32} />
        </div>

        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold text-[11px] uppercase tracking-wider border border-amber-200 dark:border-amber-800/50">
            Feature Access Restricted
          </span>
          <h2 className="text-2xl font-black text-stone-900 dark:text-white mt-3">
            {featureName || "Module"} Not Enabled
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-2 leading-relaxed">
            The <strong className="text-stone-800 dark:text-stone-200">{featureName || featureKey}</strong> feature module is currently disabled for this restaurant branch by Superadmin.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md transition inline-flex items-center justify-center gap-2"
          >
            <ArrowLeft size={14} />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
