"use client";

import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CartDrawer from "../cart/CartDrawer";
import NotificationDrawer from "../notifications/NotificationDrawer";
import LocationModal from "../location/LocationModal";
import ServiceWorkerRegister from "../pwa/ServiceWorkerRegister";
import CustomerBottomNavigation from "./CustomerBottomNavigation";

export default function AppShell({ children }) {
  const pathname = usePathname();
  const isAuthPage =
    pathname === "/auth/login" ||
    pathname === "/auth/signup" ||
    pathname === "/login";

  // Pure Customer / User Shell (Plus Jakarta Sans typography, customer navbar with live search, cart drawer, footer, PWA service worker, mobile bottom navigation)
  return (
    <div className="min-h-screen flex flex-col font-jakarta w-full max-w-full overflow-x-hidden">
      <ServiceWorkerRegister />
      {!isAuthPage && <Navbar />}
      <CartDrawer />
      <NotificationDrawer />
      <LocationModal />
      <div
        className={`flex-1 w-full max-w-full min-w-0 overflow-x-hidden ${
          isAuthPage ? "" : "pb-0"
        }`}
      >
        {children}
      </div>
      {!isAuthPage && <CustomerBottomNavigation />}
      {!isAuthPage && (
        <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
          <Footer />
        </div>
      )}
    </div>
  );
}
