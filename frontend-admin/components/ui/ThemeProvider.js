"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "pet_protocols_admin_theme";
const SHARED_KEY = "pet_protocols_theme";

function getCookie(name) {
  if (typeof document === "undefined") return null;
  const v = "; " + document.cookie;
  const parts = v.split("; " + name + "=");
  if (parts.length === 2) return decodeURIComponent(parts.pop().split(";").shift());
  return null;
}

function setCookie(name, value) {
  if (typeof document === "undefined") return;
  const maxAge = 60 * 60 * 24 * 365; // 1 year
  const baseCookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;

  // Always set standard host cookie
  document.cookie = baseCookie;

  // Attempt shared root-domain cookie if on a multi-part domain (e.g. *.petprotocols.com)
  try {
    const hostname = window.location.hostname;
    if (
      hostname &&
      hostname !== "localhost" &&
      !/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) &&
      hostname.includes(".")
    ) {
      const parts = hostname.split(".");
      if (parts.length >= 2) {
        const rootDomain = parts.slice(-2).join(".");
        document.cookie = `${baseCookie}; domain=.${rootDomain}`;
      }
    }
  } catch (e) {}
}

function getStoredThemeMode() {
  if (typeof window === "undefined") return "dark";
  try {
    const portalCookie = getCookie(STORAGE_KEY);
    const sharedCookie = getCookie(SHARED_KEY);
    const localPortal = localStorage.getItem(STORAGE_KEY);
    const localShared = localStorage.getItem(SHARED_KEY);
    const candidate = portalCookie || sharedCookie || localPortal || localShared;
    if (candidate === "light" || candidate === "dark" || candidate === "system") {
      return candidate;
    }
  } catch (e) {}
  return "dark";
}

const ACCENT_STORAGE_KEY = "pet_protocols_accent";

const ThemeContext = createContext({
  theme: "dark",
  themeMode: "dark",
  accentColor: "#f97316",
  toggleTheme: () => {},
  setThemeMode: () => {},
  setAccentColor: () => {},
  mounted: false,
});

function getSystemTheme() {
  if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export { ThemeScript } from "./ThemeScript";

export function ThemeProvider({ children }) {
  const [themeMode, setMode] = useState("dark");
  const [theme, setTheme] = useState("dark");
  const [accentColor, setAccent] = useState("#f97316");
  const [mounted, setMounted] = useState(false);

  // Apply theme to document
  const applyTheme = (resolvedTheme) => {
    setTheme(resolvedTheme);
    if (resolvedTheme === "light") {
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
    }
  };

  const applyAccent = (newAccent) => {
    if (!newAccent) return;
    setAccent(newAccent);
    if (typeof document !== "undefined") {
      document.documentElement.style.setProperty("--brand-accent", newAccent);
    }
  };

  const setAccentColor = (newAccent) => {
    if (!newAccent) return;
    applyAccent(newAccent);
    setCookie(ACCENT_STORAGE_KEY, newAccent);
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, newAccent);
    } catch (e) {}
  };

  useEffect(() => {
    let isMounted = true;
    const savedMode = getStoredThemeMode();
    let savedAccent = "#f97316";
    try {
      const accentCookie = getCookie(ACCENT_STORAGE_KEY);
      const localAccent = localStorage.getItem(ACCENT_STORAGE_KEY);
      savedAccent = accentCookie || localAccent || "#f97316";
    } catch (e) {}

    setMode(savedMode);
    const resolved = savedMode === "system" ? getSystemTheme() : (savedMode === "light" ? "light" : "dark");
    applyTheme(resolved);
    applyAccent(savedAccent);
    setMounted(true);

    // Fetch restaurant's saved appearance from API to sync authentic restaurant accent (skip on / and /login*)
    let controller = null;
    const pathname = typeof window !== "undefined" ? window.location.pathname : "";
    if (pathname && pathname !== "/" && !pathname.startsWith("/login")) {
      controller = new AbortController();
      fetch("/api/restaurant/settings", { signal: controller.signal })
        .then((res) => {
          if (res.status === 401 || res.status === 403 || !res.ok) return null;
          return res.json();
        })
        .then((data) => {
          if (!isMounted) return;
          const serverAccent = data?.success && data?.restaurant?.appearance?.primaryColor;
          if (serverAccent && serverAccent !== savedAccent) {
            setAccentColor(serverAccent);
          }
        })
        .catch(() => {});
    }

    // Listen to system changes if in system mode
    let mediaQuery = null;
    let handleChange = null;
    if (typeof window !== "undefined" && window.matchMedia) {
      mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      handleChange = (e) => {
        if (!isMounted) return;
        const currentMode = getStoredThemeMode();
        if (currentMode === "system") {
          applyTheme(e.matches ? "dark" : "light");
        }
      };
      mediaQuery.addEventListener("change", handleChange);
    }

    return () => {
      isMounted = false;
      if (controller) controller.abort();
      if (mediaQuery && handleChange) {
        mediaQuery.removeEventListener("change", handleChange);
      }
    };
  }, []);

  const setThemeMode = (newMode) => {
    setMode(newMode);
    setCookie(STORAGE_KEY, newMode);
    setCookie(SHARED_KEY, newMode);
    try {
      localStorage.setItem(STORAGE_KEY, newMode);
      localStorage.setItem(SHARED_KEY, newMode);
    } catch (e) {}

    const resolved = newMode === "system" ? getSystemTheme() : (newMode === "light" ? "light" : "dark");
    applyTheme(resolved);
  };

  const toggleTheme = () => {
    const nextMode = theme === "dark" ? "light" : "dark";
    setThemeMode(nextMode);
  };

  return (
    <ThemeContext.Provider value={{ theme, themeMode, accentColor, toggleTheme, setThemeMode, setAccentColor, mounted }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
