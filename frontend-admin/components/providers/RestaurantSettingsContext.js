"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useTheme } from "../ui/ThemeProvider";

const RestaurantSettingsContext = createContext({
  settings: null,
  enabledFeatures: null,
  loading: false,
  error: false,
  refreshSettings: async () => null,
  updateSettingsLocal: () => {},
});

export function RestaurantSettingsProvider({ children }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const { setAccentColor } = useTheme();
  const setAccentColorRef = useRef(setAccentColor);

  useEffect(() => {
    setAccentColorRef.current = setAccentColor;
  }, [setAccentColor]);

  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const abortRef = useRef(null);
  const isMountedRef = useRef(true);
  const lastFetchedForRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const isAuthPage = !pathname || pathname === "/" || pathname.startsWith("/login");
  const userId = session?.user?.id || session?.user?.email || null;
  const sessionEnabledFeatures = session?.user?.enabledFeatures;

  const refreshSettings = useCallback(async () => {
    if (status !== "authenticated" || isAuthPage) return null;

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    if (isMountedRef.current) {
      setLoading(true);
      setError(false);
    }

    try {
      const res = await fetch("/api/restaurant/settings", {
        signal: controller.signal,
        cache: "no-store",
      });

      if (res.status === 401 || res.status === 403) {
        if (isMountedRef.current && abortRef.current === controller) {
          setError(false);
          setLoading(false);
        }
        return null;
      }

      if (!res.ok) {
        throw new Error(`Settings request failed (${res.status})`);
      }

      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("application/json")) {
        throw new Error("Invalid settings response");
      }

      const data = await res.json();
      if (!isMountedRef.current || abortRef.current !== controller) return null;

      if (data?.success && data?.restaurant) {
        setSettings(data.restaurant);
        setError(false);
        lastFetchedForRef.current = userId;

        // Sync restaurant's authentic accent color cleanly once per fetch
        const serverAccent = data.restaurant.appearance?.primaryColor;
        if (serverAccent && typeof setAccentColorRef.current === "function") {
          setAccentColorRef.current(serverAccent);
        }

        // Sync kitchen active flag into localStorage cleanly
        try {
          const active =
            data.restaurant.isOpen !== false && data.restaurant.acceptingOrders !== false;
          localStorage.setItem("restaurant_kitchen_active", String(active));
        } catch {}

        return data.restaurant;
      }

      setError(true);
      return null;
    } catch (err) {
      if (err?.name === "AbortError") return null;
      if (isMountedRef.current && abortRef.current === controller) {
        setError(true);
      }
      return null;
    } finally {
      if (isMountedRef.current && abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [status, isAuthPage, userId]);

  useEffect(() => {
    if (status === "unauthenticated") {
      setSettings(null);
      setError(false);
      setLoading(false);
      lastFetchedForRef.current = null;
      return;
    }
    if (status === "authenticated" && !isAuthPage) {
      if (lastFetchedForRef.current !== userId) {
        refreshSettings();
      }
    }
  }, [status, isAuthPage, userId, refreshSettings]);

  useEffect(() => {
    if (status !== "authenticated" || isAuthPage) return;

    function handleRefreshEvent() {
      refreshSettings();
    }

    window.addEventListener("focus", handleRefreshEvent);
    window.addEventListener("pet_protocols_features_updated", handleRefreshEvent);
    return () => {
      window.removeEventListener("focus", handleRefreshEvent);
      window.removeEventListener("pet_protocols_features_updated", handleRefreshEvent);
    };
  }, [status, isAuthPage, refreshSettings]);

  const updateSettingsLocal = useCallback((updater) => {
    setSettings((prev) => (typeof updater === "function" ? updater(prev) : updater));
  }, []);

  const enabledFeatures = Array.isArray(settings?.enabledFeatures)
    ? settings.enabledFeatures
    : Array.isArray(sessionEnabledFeatures)
      ? sessionEnabledFeatures
      : null;

  return (
    <RestaurantSettingsContext.Provider
      value={{
        settings,
        enabledFeatures,
        loading,
        error,
        refreshSettings,
        updateSettingsLocal,
      }}
    >
      {children}
    </RestaurantSettingsContext.Provider>
  );
}

export function useRestaurantSettings() {
  return useContext(RestaurantSettingsContext);
}
