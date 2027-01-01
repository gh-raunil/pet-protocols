"use client";

import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import SettingsSidebar, { SETTINGS_GROUPS } from "./components/SettingsSidebar";
import { useTheme } from "@/components/ui/ThemeProvider";

// Sections
import GeneralSection from "./components/GeneralSection";
import BusinessSection from "./components/BusinessSection";
import OrderingSection from "./components/OrderingSection";
import MenuSection from "./components/MenuSection";
import OffersSection from "./components/OffersSection";
import PaymentsSection from "./components/PaymentsSection";
import DeliverySection from "./components/DeliverySection";
import StaffSection from "./components/StaffSection";
import AppearanceSection from "./components/AppearanceSection";
import SecuritySection from "./components/SecuritySection";
import ProfileSection from "./components/ProfileSection";
import AdvancedSection from "./components/AdvancedSection";

import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Save,
  RefreshCw,
} from "lucide-react";

const ALL_VALID_TABS = new Set(
  SETTINGS_GROUPS.flatMap((group) => group.items.map((item) => item.id))
);

function isTabAllowed(tabId, enabledFeatures) {
  if (!tabId || !ALL_VALID_TABS.has(tabId)) return false;
  if (Array.isArray(enabledFeatures)) {
    if (tabId === "delivery" && !enabledFeatures.includes("delivery")) return false;
    if (tabId === "offers" && !enabledFeatures.includes("offers")) return false;
  }
  return true;
}

const DEFAULT_FORM = {
  name: "",
  shortDescription: "",
  fullDescription: "",
  description: "",
  cuisineType: ["Fast Food"],
  category: "Casual Dining",
  tags: ["Pet Friendly"],
  image: "",
  bannerImage: "",
  phone: "",
  whatsappNumber: "",
  email: "",
  supportEmail: "",
  showPhoneToCustomers: true,
  showWhatsappToCustomers: true,
  address: {
    street: "",
    buildingFloor: "",
    landmark: "",
    city: "",
    state: "",
    pincode: "",
    country: "India",
    latitude: 0,
    longitude: 0,
  },
  regionalSettings: {
    currency: "INR",
    currencySymbol: "₹",
    timezone: "Asia/Kolkata",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "12-hour",
  },
  isOpen: true,
  acceptingOrders: true,
  isTemporarilyClosed: false,
  closureReason: "",
  weeklyHours: {
    monday: { isOpen: true, slots: [{ open: "10:00", close: "23:00" }] },
    tuesday: { isOpen: true, slots: [{ open: "10:00", close: "23:00" }] },
    wednesday: { isOpen: true, slots: [{ open: "10:00", close: "23:00" }] },
    thursday: { isOpen: true, slots: [{ open: "10:00", close: "23:00" }] },
    friday: { isOpen: true, slots: [{ open: "10:00", close: "23:00" }] },
    saturday: { isOpen: true, slots: [{ open: "10:00", close: "23:00" }] },
    sunday: { isOpen: true, slots: [{ open: "10:00", close: "23:00" }] },
  },
  specialHours: [],
  prepTimeSettings: { defaultMinutes: 25, minMinutes: 15, maxMinutes: 60 },
  orderTypes: { delivery: true, pickup: true },
  orderingSettings: {
    autoAcceptOrders: false,
    requireOrderConfirmation: true,
    estimatedProcessingMinutes: 20,
    autoCancelTimeoutMinutes: 15,
    uncollectedTimeoutMinutes: 60,
    autoDismissUncollectedOrders: true,
  },
  orderLimits: { minOrderAmount: 0, maxOrderAmount: 50000, maxItemsPerOrder: 30 },
  cancellationSettings: {
    allowCustomerCancel: true,
    customerCancelWindowMinutes: 5,
    allowRestaurantCancel: true,
    requireCancelReason: true,
  },
  menuSettings: {
    productsVisible: true,
    showUnavailableProducts: true,
    defaultProductAvailable: true,
    outOfStockBehavior: "mark_unavailable",
    allowCustomization: true,
    categoriesVisible: true,
    categoryOrdering: "manual",
    hideEmptyCategories: true,
    menuVisible: true,
    showFeaturedProducts: true,
    showFeaturedCategories: true,
    enableSearch: true,
    enableFilters: true,
  },
  paymentSettings: {
    onlinePaymentEnabled: true,
    codEnabled: true,
    copEnabled: true,
    testPaymentMode: true,
  },
  taxSettings: {
    enabled: false,
    percentage: 5,
    inclusive: false,
    label: "GST",
  },
  chargeSettings: {
    packagingFee: 0,
    serviceFee: 0,
    convenienceFee: 0,
    flatDeliveryFee: 40,
    freeDeliveryThreshold: 500,
  },
  deliverySettings: {
    deliveryEnabled: true,
    pickupEnabled: true,
    deliveryRadiusKm: 10,
    serviceablePincodes: [],
    estimatedDeliveryMinutes: 35,
    minDeliveryMinutes: 20,
    maxDeliveryMinutes: 60,
    staffAssignmentMethod: "manual",
  },
  notificationSettings: {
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
    channels: { inApp: true, email: true, whatsapp: false, push: true },
    audioChime: "bell",
  },
  appearance: {
    theme: "dark",
    primaryColor: "#f97316",
    secondaryColor: "#10141f",
    announcement: "",
  },
};

export default function SettingsClient() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { themeMode, setThemeMode, setAccentColor, mounted: themeMounted } = useTheme();
  const enabledFeatures = session?.user?.enabledFeatures;

  // Active section management (validate against known & enabled tabs)
  const rawInitialTab = searchParams.get("tab");
  const initialTab = isTabAllowed(rawInitialTab, enabledFeatures) ? rawInitialTab : "general";
  const [activeSection, setActiveSection] = useState(initialTab);
  const contentPanelRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const savedThemeModeRef = useRef(null);
  const setAccentColorRef = useRef(setAccentColor);
  useEffect(() => {
    setAccentColorRef.current = setAccentColor;
  }, [setAccentColor]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [meta, setMeta] = useState({});
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Main Form State
  const [form, setForm] = useState(DEFAULT_FORM);
  const [initialFormJson, setInitialFormJson] = useState("");

  // Check for unsaved changes
  const hasUnsavedChanges = useMemo(() => {
    if (!initialFormJson) return false;
    return JSON.stringify(form) !== initialFormJson;
  }, [form, initialFormJson]);

  // Helper to show feedback with proper timeout cleanup
  const showFeedback = useCallback((type, message, durationMs = 0) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setFeedback({ type, message });
    if (durationMs > 0) {
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback({ type: "", message: "" });
        feedbackTimerRef.current = null;
      }, durationMs);
    }
  }, []);

  // Clear pending feedback timer on unmount
  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Track clean themeMode baseline so Cancel reverts only unsaved theme changes
  useEffect(() => {
    if (themeMounted && !hasUnsavedChanges) {
      savedThemeModeRef.current = themeMode;
    }
  }, [themeMounted, themeMode, hasUnsavedChanges]);

  // Warn before closing/reloading tab with unsaved changes
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    function handleBeforeUnload(e) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Sync tab with URL and fallback to "general" if invalid or disabled
  useEffect(() => {
    const tab = searchParams.get("tab");
    const nextTab = isTabAllowed(tab, enabledFeatures) ? tab : "general";

    setActiveSection((prev) => {
      if (prev === nextTab) return prev;
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (contentPanelRef.current) {
        contentPanelRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
      return nextTab;
    });

    if (tab && tab !== nextTab && typeof window !== "undefined") {
      const fallbackUrl = "/settings?tab=general";
      window.history.replaceState({ ...window.history.state, as: fallbackUrl, url: fallbackUrl }, "", fallbackUrl);
    }
  }, [searchParams, enabledFeatures]);

  // Auth Protection — Redirect unauthenticated users and route staff to orders
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated" && session?.user?.role === "staff") {
      router.replace("/orders");
    }
  }, [status, session, router]);

  // Update URL tab & scroll content pane to top
  function handleSelectSection(id) {
    const nextId = isTabAllowed(id, enabledFeatures) ? id : "general";
    setActiveSection(nextId);
    if (typeof window !== "undefined") {
      const newUrl = `/settings?tab=${nextId}`;
      window.history.replaceState({ ...window.history.state, as: newUrl, url: newUrl }, "", newUrl);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (contentPanelRef.current) {
      contentPanelRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // Load Settings (gated on authenticated non-staff session, with AbortController & response guards)
  useEffect(() => {
    if (status !== "authenticated" || session?.user?.role === "staff") return;

    const controller = new AbortController();

    async function loadSettings() {
      try {
        setLoading(true);
        const res = await fetch("/api/restaurant/settings", { signal: controller.signal });
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json") ? await res.json() : null;

        if (!res.ok || !data?.success || !data?.restaurant) {
          showFeedback("error", data?.message || "Failed to load settings.");
          return;
        }

        const r = data.restaurant;
        const populated = {
          name: r.name || "",
          shortDescription: r.shortDescription || r.description || "",
          fullDescription: r.fullDescription || "",
          description: r.description || "",
          cuisineType: Array.isArray(r.cuisineType) ? r.cuisineType : ["Fast Food"],
          category: r.category || "Casual Dining",
          tags: Array.isArray(r.tags) ? r.tags : ["Pet Friendly"],
          image: r.image || "",
          bannerImage: r.bannerImage || "",
          phone: r.phone || "",
          whatsappNumber: r.whatsappNumber || "",
          email: r.email || "",
          supportEmail: r.supportEmail || "",
          showPhoneToCustomers: r.showPhoneToCustomers ?? true,
          showWhatsappToCustomers: r.showWhatsappToCustomers ?? true,
          address: {
            street: r.address?.street || "",
            buildingFloor: r.address?.buildingFloor || "",
            landmark: r.address?.landmark || "",
            city: r.address?.city || "",
            state: r.address?.state || "",
            pincode: r.address?.pincode || "",
            country: r.address?.country || "India",
            latitude: r.address?.latitude || 0,
            longitude: r.address?.longitude || 0,
          },
          regionalSettings: {
            currency: r.regionalSettings?.currency || "INR",
            currencySymbol: r.regionalSettings?.currencySymbol || "₹",
            timezone: r.regionalSettings?.timezone || "Asia/Kolkata",
            dateFormat: r.regionalSettings?.dateFormat || "DD/MM/YYYY",
            timeFormat: r.regionalSettings?.timeFormat || "12-hour",
          },
          isOpen: r.isOpen ?? true,
          acceptingOrders: r.acceptingOrders ?? true,
          isTemporarilyClosed: r.isTemporarilyClosed ?? false,
          closureReason: r.closureReason || "",
          weeklyHours: r.weeklyHours || DEFAULT_FORM.weeklyHours,
          specialHours: Array.isArray(r.specialHours) ? r.specialHours : [],
          prepTimeSettings: r.prepTimeSettings || DEFAULT_FORM.prepTimeSettings,
          orderTypes: r.orderTypes || DEFAULT_FORM.orderTypes,
          orderingSettings: r.orderingSettings || DEFAULT_FORM.orderingSettings,
          orderLimits: r.orderLimits || DEFAULT_FORM.orderLimits,
          cancellationSettings: r.cancellationSettings || DEFAULT_FORM.cancellationSettings,
          menuSettings: r.menuSettings || DEFAULT_FORM.menuSettings,
          paymentSettings: r.paymentSettings || DEFAULT_FORM.paymentSettings,
          taxSettings: r.taxSettings || DEFAULT_FORM.taxSettings,
          chargeSettings: r.chargeSettings || DEFAULT_FORM.chargeSettings,
          deliverySettings: r.deliverySettings || DEFAULT_FORM.deliverySettings,
          notificationSettings: r.notificationSettings || DEFAULT_FORM.notificationSettings,
          appearance: r.appearance || DEFAULT_FORM.appearance,
        };
        setForm(populated);
        setInitialFormJson(JSON.stringify(populated));
        if (r.appearance?.primaryColor) {
          setAccentColorRef.current(r.appearance.primaryColor);
        }
        if (data.meta) setMeta(data.meta);
      } catch (err) {
        if (err?.name === "AbortError") return;
        console.error(err);
        showFeedback("error", "Failed to connect to restaurant settings server.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadSettings();
    return () => controller.abort();
  }, [status, session?.user?.role, showFeedback]);

  function handleFieldChange(field, value) {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  // Save Settings (snapshot payload sent over the wire)
  async function handleSaveSettings() {
    const payloadJson = JSON.stringify(form);
    const savedTheme = themeMode;
    try {
      setSaving(true);
      showFeedback("", "");

      const res = await fetch("/api/restaurant/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: payloadJson,
      });
      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await res.json() : null;

      if (res.ok && data?.success) {
        setInitialFormJson(payloadJson);
        savedThemeModeRef.current = savedTheme;
        showFeedback("success", "All changes saved successfully!", 4000);
      } else {
        showFeedback("error", data?.message || "Failed to save settings.");
      }
    } catch (err) {
      console.error(err);
      showFeedback("error", "An unexpected error occurred while saving.");
    } finally {
      setSaving(false);
    }
  }

  // Cancel / Revert changes (including accentColor & themeMode)
  function handleCancelChanges() {
    if (initialFormJson) {
      try {
        const parsed = JSON.parse(initialFormJson);
        const themeWasEdited = form.appearance?.theme !== parsed.appearance?.theme;
        setForm(parsed);
        if (parsed.appearance?.primaryColor) {
          setAccentColor(parsed.appearance.primaryColor);
        }
        if (themeWasEdited) {
          const revertMode = savedThemeModeRef.current || parsed.appearance?.theme;
          if (revertMode) {
            setThemeMode(revertMode);
          }
        }
        showFeedback("success", "Unsaved changes discarded.", 3000);
      } catch (e) {
        console.error(e);
      }
    }
  }

  // Reset to Defaults (used by Advanced Section modal & top button confirmation modal)
  function handleResetDefaults() {
    setForm((prev) => ({
      ...prev,
      isOpen: true,
      acceptingOrders: true,
      isTemporarilyClosed: false,
      closureReason: "",
      prepTimeSettings: { defaultMinutes: 25, minMinutes: 15, maxMinutes: 60 },
      orderLimits: { minOrderAmount: 0, maxOrderAmount: 50000, maxItemsPerOrder: 30 },
      taxSettings: { enabled: false, percentage: 5, inclusive: false, label: "GST" },
      chargeSettings: { packagingFee: 0, serviceFee: 0, convenienceFee: 0, flatDeliveryFee: 40, freeDeliveryThreshold: 500 },
      deliverySettings: { ...prev.deliverySettings, deliveryRadiusKm: 10, estimatedDeliveryMinutes: 35 },
    }));
    showFeedback("success", "Parameters reset to factory defaults. Click Save to persist.");
  }

  return (
    <div className="p-3 sm:p-4 lg:p-6 max-w-7xl mx-auto w-full font-jakarta flex flex-col min-w-0">
      {/* Short & Minimal Header */}
      <div className="flex items-center justify-between gap-3 border-b border-stone-200/60 dark:border-white/10 pb-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
          <h1 className="text-sm sm:text-base font-bold tracking-tight text-stone-900 dark:text-white truncate">
            Branch Settings & Administration
          </h1>
          <span className="hidden md:inline text-xs text-stone-500 dark:text-stone-400 font-normal truncate">
            — Operations, ordering rules, staff roles & configuration
          </span>
        </div>

        <button
          type="button"
          onClick={() => setResetConfirmOpen(true)}
          className="shrink-0 text-[11px] font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white px-2.5 py-1 rounded-lg border border-stone-200 dark:border-white/10 hover:bg-stone-50 dark:hover:bg-white/5 transition cursor-pointer"
        >
          Reset Defaults
        </button>
      </div>

      {/* Main Two-Pane Layout: Left Sidebar Sticky & Right Content Panel Natural Scroll */}
      <div className="flex-1 min-w-0 flex flex-col lg:flex-row gap-5 pt-4 items-start">
        {/* Component 1: Left Settings Nav Menu */}
        <div className="w-full lg:w-64 xl:w-72 shrink-0 bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-3 shadow-xs lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto subtle-scrollbar">
          <SettingsSidebar
            activeSection={activeSection}
            onSelectSection={handleSelectSection}
          />
        </div>

        {/* Component 2: Right Settings Content Panel */}
        <div
          ref={contentPanelRef}
          className="flex-1 w-full min-w-0 bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-4 sm:p-6 lg:p-7 shadow-xs overflow-x-hidden"
        >
          {/* Global Feedback Alert */}
          {feedback.message && (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={`mb-6 p-4 rounded-2xl flex items-center gap-3 text-sm font-medium ${
                feedback.type === "success"
                  ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                  : "bg-red-500/15 border border-red-500/30 text-red-700 dark:text-red-400"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {loading ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <RefreshCw className="w-8 h-8 text-orange-500 animate-spin mx-auto" />
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading settings...</p>
            </div>
          ) : (
            <div>
              {activeSection === "general" && (
                <GeneralSection
                  form={form}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  saving={saving}
                />
              )}

              {activeSection === "business" && (
                <BusinessSection
                  form={form}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  saving={saving}
                  hasUnsavedChanges={hasUnsavedChanges}
                />
              )}

              {activeSection === "ordering" && (
                <OrderingSection
                  form={form}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  saving={saving}
                />
              )}

              {activeSection === "payments" && (
                <PaymentsSection
                  form={form}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  saving={saving}
                />
              )}

              {activeSection === "menu" && (
                <MenuSection
                  form={form}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  saving={saving}
                />
              )}

              {activeSection === "offers" && <OffersSection />}

              {activeSection === "delivery" && (
                <DeliverySection
                  form={form}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  saving={saving}
                />
              )}

              {activeSection === "staff" && <StaffSection />}

              {activeSection === "appearance" && (
                <AppearanceSection
                  form={form}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  saving={saving}
                />
              )}

              {activeSection === "profile" && <ProfileSection />}

              {activeSection === "security" && <SecuritySection />}

              {activeSection === "advanced" && (
                <AdvancedSection
                  form={form}
                  meta={meta}
                  onChange={handleFieldChange}
                  onSave={handleSaveSettings}
                  onResetDefaults={handleResetDefaults}
                  saving={saving}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Top Reset Defaults Button */}
      {resetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-defaults-title"
          onClick={() => setResetConfirmOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#10141f] border border-red-200 dark:border-red-500/40 rounded-2xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-4 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 id="reset-defaults-title" className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                Reset Parameters to Defaults?
              </h2>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              This will reset store status, prep times, order limits, taxes, fees, and delivery defaults in the form. Changes will not be saved until you click Save Changes.
            </p>
            <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="cursor-pointer px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetConfirmOpen(false);
                  handleResetDefaults();
                }}
                className="cursor-pointer px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-600/25 transition-all"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Floating Bottom Action Bar for Unsaved Changes */}
      {hasUnsavedChanges && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-4 right-4 sm:left-auto sm:right-10 z-50 flex items-center justify-between sm:justify-start gap-3 px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-[#10141f]/95 border border-zinc-200 dark:border-zinc-800 shadow-2xl backdrop-blur-md animate-fade-in transition-all">
          <div className="flex items-center gap-2 pr-1">
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
            <span className="text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              Unsaved changes
            </span>
          </div>
          <button
            onClick={handleCancelChanges}
            disabled={saving}
            type="button"
            className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            type="button"
            className="px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
