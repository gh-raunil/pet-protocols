"use client";

import { useEffect } from "react";

export default function AdminServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          reg.update().catch(() => {});
        })
        .catch((err) => {
          console.warn("[AdminServiceWorkerRegister] Service Worker registration failed:", err);
        });
    };

    // Defer SW registration until after page load/idle so it doesn't compete with first paint
    const schedule = () => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(register, { timeout: 4000 });
      } else {
        setTimeout(register, 1500);
      }
    };

    if (document.readyState === "complete") {
      schedule();
    } else {
      window.addEventListener("load", schedule, { once: true });
      return () => window.removeEventListener("load", schedule);
    }
  }, []);

  return null;
}
