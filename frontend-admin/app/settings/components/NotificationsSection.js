"use client";

import { useState, useEffect } from "react";
import {
  Bell,
  Volume2,
  Mail,
  MessageSquare,
  Smartphone,
  Play,
  CheckCircle2,
  Send,
  AlertCircle,
  Laptop,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { CHIME_OPTIONS, getSavedChime, setSavedChime, playChime } from "@/lib/soundChimes";
import { useWebPush, getDeviceLabel } from "@/hooks/useWebPush";

export default function NotificationsSection({ form, onChange, onSave, saving }) {
  const notif = form.notificationSettings || {
    customerOrderPlaced: true,
    customerOrderConfirmed: true,
    customerOrderPreparing: true,
    customerOrderReady: true,
    customerOutForDelivery: true,
    customerDelivered: true,
    customerCancelled: true,
    restaurantNewOrder: true,
    restaurantCancelledOrder: true,
    restaurantPaymentFailure: true,
    restaurantCustomerMessage: true,
    channels: { inApp: true, email: false, whatsapp: false, push: true },
    audioChime: "bell",
  };

  const [currentChime, setCurrentChime] = useState("bell");
  const [deviceLabel, setDeviceLabel] = useState("Kitchen Terminal");

  const {
    isSupported: isPushSupported,
    permission: pushPermission,
    isSubscribed: isPushSubscribed,
    isLoading: isPushLoading,
    subscribe: subscribePush,
    unsubscribe: unsubscribePush,
    sendTest: sendTestPush,
    devices,
    loadingDevices,
    fetchDevices,
    revokeDevice,
  } = useWebPush();

  useEffect(() => {
    setDeviceLabel(getDeviceLabel());
    fetchDevices();
  }, [fetchDevices]);

  useEffect(() => {
    const localChime = typeof window !== "undefined" ? localStorage.getItem("pet_protocols_chime_sound") : null;
    setCurrentChime(notif.audioChime || localChime || getSavedChime() || "bell");
  }, [notif.audioChime]);

  function handleChimeSelect(chimeId) {
    setCurrentChime(chimeId);
    setSavedChime(chimeId);
    playChime(chimeId, 1.0);
    onChange("notificationSettings", { ...notif, audioChime: chimeId });
  }

  function handleTestChime() {
    playChime(currentChime, 1.0);
  }

  function updateNotif(field, val) {
    onChange("notificationSettings", { ...notif, [field]: val });
  }

  function updateChannel(channel, val) {
    onChange("notificationSettings", {
      ...notif,
      channels: { ...(notif.channels || {}), [channel]: val },
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">Notifications & Sound Alerts</h1>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
          Configure customer status broadcasts, staff kitchen alerts, supported dispatch channels, and order chime audio.
        </p>
      </div>

      {/* D. Order Audio Chime */}
      <section className="bg-white dark:bg-[#10141f]/90 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800/80">
          <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">Order Chime & Audio Alerts</h2>
            <p className="text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400">Play an audible chime whenever an order is submitted</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700/60 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-white">Kitchen Alert Sound Tone</div>
              <div className="text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400">Synthesized Web Audio alert when incoming order arrives</div>
            </div>
            <button
              type="button"
              onClick={handleTestChime}
              className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 text-orange-700 dark:text-orange-400 text-xs font-semibold border border-orange-500/30 transition-colors w-fit"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Preview Sound
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {CHIME_OPTIONS.map((chime) => {
              const isSelected = currentChime === chime.id;
              return (
                <button
                  key={chime.id}
                  type="button"
                  onClick={() => handleChimeSelect(chime.id)}
                  className={`cursor-pointer p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? "bg-orange-500/15 border-orange-500/50 text-orange-700 dark:text-orange-400"
                      : "bg-white dark:bg-zinc-800/60 border-zinc-200 dark:border-zinc-700/60 text-zinc-800 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{chime.label}</span>
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />}
                  </div>
                  <span className="text-[10px] text-zinc-600 dark:text-zinc-400 block mt-1">{chime.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* C. Channels */}
      <section className="bg-white dark:bg-[#10141f]/90 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 transition-colors">
        <div className="flex items-center gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800/80">
          <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">Delivery Channels</h2>
            <p className="text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400">Channels used to deliver order notifications</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* In-App Live Alerts */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-900 dark:text-white">In-App Live Alerts</div>
                <div className="text-xs text-zinc-600 dark:text-zinc-400">Dashboard popups & live kitchen order toasts</div>
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 px-2.5 py-1 rounded-md border border-emerald-500/30 shrink-0">
              Active Channel
            </span>
          </div>

          {/* Browser Push Channel */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-900 dark:text-white">Web Push Channel</div>
                <div className="text-xs text-zinc-600 dark:text-zinc-400">VAPID background push to kitchen terminals</div>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={notif.channels?.push ?? true}
                onChange={(e) => updateChannel("push", e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-zinc-300 dark:bg-zinc-700 peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-orange-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:peer-focus-visible:ring-offset-zinc-900 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-orange-500"></div>
            </label>
          </div>

          {/* Email Notifications (Unavailable) */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-zinc-100/70 dark:bg-zinc-800/20 border border-zinc-200 dark:border-zinc-800 opacity-70">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-zinc-200 dark:bg-zinc-700/40 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-2 flex-wrap">
                  <span>Email Receipts</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700/50 text-zinc-600 dark:text-zinc-400 font-mono">
                    No SMTP Configured
                  </span>
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-500">Transactional email integration unavailable</div>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-500 bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 shrink-0">
              Unavailable
            </span>
          </div>

          {/* WhatsApp Alerts (Unavailable) */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-zinc-100/70 dark:bg-zinc-800/20 border border-zinc-200 dark:border-zinc-800 opacity-70">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-zinc-200 dark:bg-zinc-700/40 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-2 flex-wrap">
                  <span>WhatsApp Alerts</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700/50 text-zinc-600 dark:text-zinc-400 font-mono">
                    Gateway Not Connected
                  </span>
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-500">WhatsApp Business API delivery unavailable</div>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-500 bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 shrink-0">
              Unavailable
            </span>
          </div>
        </div>

        {/* Device Push Notifications Box */}
        <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700/60 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
                <Laptop className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-900 dark:text-white flex items-center gap-2 flex-wrap">
                  <span>Push on This Device ({deviceLabel})</span>
                  {isPushSupported ? (
                    isPushSubscribed ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Subscribed
                      </span>
                    ) : pushPermission === "denied" ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Blocked in Browser
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                        Not Enabled
                      </span>
                    )
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-400">
                      Unsupported
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  Receive instant incoming order and cancellation alerts on this device even when the kitchen dashboard tab is closed.
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isPushSubscribed ? (
                <>
                  <button
                    type="button"
                    onClick={sendTestPush}
                    disabled={isPushLoading}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold border border-zinc-300 dark:border-zinc-700 transition-colors"
                  >
                    <Send className="w-3 h-3 text-orange-600 dark:text-orange-400" />
                    Test Alert
                  </button>
                  <button
                    type="button"
                    onClick={unsubscribePush}
                    disabled={isPushLoading}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 text-xs font-semibold border border-rose-500/30 transition-colors"
                  >
                    Disable Device
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={subscribePush}
                  disabled={isPushLoading || !isPushSupported}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-semibold shadow-md shadow-orange-500/20 transition-colors"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {isPushLoading ? "Enabling..." : "Enable Push on this Device"}
                </button>
              )}
            </div>
          </div>

          {pushPermission === "denied" && (
            <div className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1.5 pt-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              Notifications are blocked in your browser. Click the lock icon in your browser address bar to allow notifications for this site.
            </div>
          )}
        </div>

        {/* Registered Kitchen Devices List */}
        <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700/60 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
              <Laptop className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              <span>Registered Kitchen Devices ({devices.length})</span>
            </div>
            <button
              type="button"
              onClick={fetchDevices}
              disabled={loadingDevices}
              className="text-[11px] text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${loadingDevices ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loadingDevices && devices.length === 0 ? (
            <div className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
              Loading registered kitchen devices...
            </div>
          ) : devices.length === 0 ? (
            <div className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
              No registered kitchen devices found for this account. Enable push on this device to register it.
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              {devices.map((dev) => {
                const rawDate = dev.lastUsed || dev.createdAt;
                const parsedDate = rawDate ? new Date(rawDate) : null;
                const formattedDate =
                  parsedDate && !Number.isNaN(parsedDate.getTime())
                    ? parsedDate.toLocaleDateString()
                    : "Unknown";
                return (
                  <div
                    key={dev.id}
                    className="p-3 rounded-lg bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shrink-0">
                        <Laptop className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold text-zinc-900 dark:text-white truncate block">
                          {dev.deviceLabel || "Kitchen Terminal"}
                        </span>
                        <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block truncate">
                          Last Active: {formattedDate}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => revokeDevice(dev.id)}
                      className="p-1.5 rounded text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                      title="Revoke device notifications"
                      aria-label={`Revoke ${dev.deviceLabel || "Kitchen Terminal"}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* A & B. Customer & Restaurant Event Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Customer Alerts */}
        <section className="bg-white dark:bg-[#10141f]/90 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 transition-colors">
          <div className="pb-3 border-b border-zinc-200 dark:border-zinc-800/80">
            <h2 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">Customer Order Notifications</h2>
            <p className="text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400">Statuses triggered to buyer</p>
          </div>

          {[
            { key: "customerOrderPlaced", label: "Order Placed" },
            { key: "customerOrderConfirmed", label: "Order Confirmed" },
            { key: "customerOrderPreparing", label: "Kitchen Preparing" },
            { key: "customerOrderReady", label: "Order Ready" },
            { key: "customerOutForDelivery", label: "Out For Delivery" },
            { key: "customerDelivered", label: "Delivered" },
            { key: "customerCancelled", label: "Cancelled" },
          ].map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between text-xs py-1.5">
              <span className="text-zinc-700 dark:text-zinc-300 font-medium">{label}</span>
              <input
                type="checkbox"
                checked={notif[key] ?? true}
                onChange={(e) => updateNotif(key, e.target.checked)}
                className="w-4 h-4 rounded accent-orange-500 bg-white dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 cursor-pointer focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
              />
            </div>
          ))}
        </section>

        {/* Restaurant Kitchen Alerts */}
        <section className="bg-white dark:bg-[#10141f]/90 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 transition-colors">
          <div className="pb-3 border-b border-zinc-200 dark:border-zinc-800/80">
            <h2 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">Restaurant Admin Alerts</h2>
            <p className="text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400">Events notifying kitchen & managers</p>
          </div>

          {[
            { key: "restaurantNewOrder", label: "New Order Submitted" },
            { key: "restaurantCancelledOrder", label: "Order Cancelled by Customer" },
            { key: "restaurantPaymentFailure", label: "Payment Transaction Failure" },
            { key: "restaurantCustomerMessage", label: "Customer Message / Special Note" },
          ].map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between text-xs py-1.5">
              <span className="text-zinc-700 dark:text-zinc-300 font-medium">{label}</span>
              <input
                type="checkbox"
                checked={notif[key] ?? true}
                onChange={(e) => updateNotif(key, e.target.checked)}
                className="w-4 h-4 rounded accent-orange-500 bg-white dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 cursor-pointer focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
              />
            </div>
          ))}
        </section>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-2">
        <button
          onClick={onSave}
          disabled={saving}
          type="button"
          className="cursor-pointer px-5 sm:px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-orange-500/25 transition-all flex items-center gap-2"
        >
          {saving ? "Saving Changes..." : "Save Notification Preferences"}
        </button>
      </div>
    </div>
  );
}
