"use client";
import { SessionProvider } from "next-auth/react";
import { RestaurantSettingsProvider } from "@/components/providers/RestaurantSettingsContext";

export default function Providers({ children }) {
  return (
    <SessionProvider>
      <RestaurantSettingsProvider>{children}</RestaurantSettingsProvider>
    </SessionProvider>
  );
}
