"use client";

import { useState, useEffect } from "react";
import { Bell, X, Sparkles, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { useWebPush } from "@/hooks/useWebPush";

export default function DeliveryPushPrompt({ className = "", compact = false }) {
  const {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    subscribe,
  } = useWebPush();

  const [hasCheckedStorage, setHasCheckedStorage] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      // Use sessionStorage so user isn't permanently locked out of notifications
      const dismissed = sessionStorage.getItem("pet_delivery_push_prompt_dismissed_session") === "true";
      setIsDismissed(dismissed);
    } catch (e) {
      setIsDismissed(false);
    } finally {
      setHasCheckedStorage(true);
    }
  }, []);

  if (!hasCheckedStorage || !isSupported || isDismissed) {
    return null;
  }

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem("pet_delivery_push_prompt_dismissed_session", "true");
    } catch (e) {}
  };

  const handleEnable = async () => {
    await subscribe({ showToast: true });
  };

  // State A: Already Subscribed (Clean, high-contrast confirmation pill or hidden if compact)
  if (isSubscribed) {
    if (compact) return null;
    return (
      <div
        role="status"
        className={`relative overflow-hidden rounded-2xl bg-[var(--bg-card)] border border-emerald-500/35 p-3 sm:p-4 text-xs flex items-center justify-between gap-3 shadow-xs animate-[fadeIn_0.2s_ease-out] ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
            <CheckCircle2 size={16} />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-[var(--text-main)] block leading-snug">
              Live Order Alerts Active
            </span>
            <span className="text-[11px] text-emerald-800/85 dark:text-emerald-300/85 block mt-0.5 leading-snug">
              You will receive push updates for cooking and delivery on this device.
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="min-w-[36px] min-h-[36px] rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-sub)] transition flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Dismiss confirmation"
        >
          <X size={15} />
        </button>
      </div>
    );
  }

  // State B: Permission Denied (High-contrast guide without repeated prompt dialogs)
  if (permission === "denied") {
    return (
      <div
        role="alert"
        className={`relative overflow-hidden rounded-2xl bg-[var(--bg-card)] border border-rose-500/35 p-4 text-xs shadow-xs animate-[fadeIn_0.2s_ease-out] ${className}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/25 flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircle size={18} />
            </div>
            <div className="space-y-1 min-w-0">
              <h4 className="font-bold text-[var(--text-main)]">Order Alerts are Blocked in Browser</h4>
              <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
                Notifications are blocked for this site. To receive live delivery alerts, tap the padlock / info icon in your browser address bar (or Android App Info) and allow Notifications.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="min-w-[36px] min-h-[36px] rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-sub)] transition flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Dismiss banner"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  // State C: Permission is Granted, but Push Subscription is missing (Common on Android TWA!)
  if (permission === "granted") {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl bg-[var(--bg-card)] border border-orange-500/35 p-4 sm:p-5 shadow-xs transition-colors animate-[fadeIn_0.2s_ease-out] ${className}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/15 text-orange-700 dark:text-orange-400 flex items-center justify-center shrink-0 border border-orange-500/25">
              <Bell size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-extrabold text-[var(--text-main)]">
                  Activate Live Order Alerts
                </h3>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                  Permission Ready
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                Notification permission is granted. Tap below to link this device to live cooking and dispatch updates.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[38px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] px-3 py-2 rounded-xl transition cursor-pointer"
            >
              Later
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={handleEnable}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-extrabold text-xs shadow-sm active:scale-95 transition flex items-center gap-1.5 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>Activating...</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} />
                  <span>Activate Alerts</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // State D: Permission is Default (Prompt unprompted user)
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[var(--bg-card)] border border-orange-500/30 p-4 sm:p-5 shadow-xs transition-colors animate-[fadeIn_0.2s_ease-out] ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-orange-500/15 text-orange-700 dark:text-orange-400 flex items-center justify-center shrink-0 border border-orange-500/25">
            <Bell size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-[var(--text-main)]">
                Get Live Order Alerts
              </h3>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-800 dark:text-orange-300 border border-orange-500/30">
                Recommended
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              Receive lock-screen alerts when your food is confirmed, cooking, and arriving at your door.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[38px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] px-3 py-2 rounded-xl transition cursor-pointer"
          >
            Not now
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={handleEnable}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-extrabold text-xs shadow-sm active:scale-95 transition flex items-center gap-1.5 cursor-pointer"
          >
            {isLoading ? (
              <>
                <RefreshCw size={13} className="animate-spin" />
                <span>Enabling...</span>
              </>
            ) : (
              <>
                <Sparkles size={13} />
                <span>Enable Alerts</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
