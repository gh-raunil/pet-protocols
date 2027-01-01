"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bike, ShoppingBag, ChefHat, User, Wallet } from "lucide-react";
import { useSession } from "next-auth/react";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { data: session } = useSession();

  // Hide on authentication screens
  if (pathname === "/login" || pathname === "/login/staff") {
    return null;
  }

  const isStaff = session?.user?.role === "staff";
  const staffRoles = Array.isArray(session?.user?.staffRoles)
    ? session.user.staffRoles.map((r) => String(r).toLowerCase())
    : [String(session?.user?.staffRole || "").toLowerCase()].filter(Boolean);
  const isCashierOnly =
    isStaff &&
    staffRoles.some((r) => r.includes("cashier")) &&
    !staffRoles.some((r) => r.includes("kitchen"));

  // Core navigation items for delivery & operations staff on mobile
  const navItems = [
    {
      label: "Deliveries",
      href: "/delivery",
      icon: Bike,
      active: pathname === "/delivery",
    },
    {
      label: "Orders",
      href: "/orders",
      icon: ShoppingBag,
      active: pathname === "/orders",
    },
    {
      label: isCashierOnly ? "Billing" : "Kitchen",
      href: isCashierOnly ? "/cashier" : "/kitchen",
      icon: isCashierOnly ? Wallet : ChefHat,
      active: pathname === "/kitchen" || pathname === "/cashier",
    },
    {
      label: "Profile",
      href: "/profile",
      icon: User,
      active: pathname === "/profile",
    },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0b0f19]/95 backdrop-blur-md border-t border-stone-200/80 dark:border-white/10 px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] shadow-lg"
      aria-label="Mobile Navigation"
    >
      <div className="flex items-center justify-around max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.active;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 min-h-[46px] flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer active:scale-95 ${
                isActive
                  ? "text-[var(--brand-accent,#f97316)] font-bold"
                  : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 font-medium"
              }`}
            >
              <div
                className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
                  isActive
                    ? "bg-orange-500/10 dark:bg-orange-500/20"
                    : ""
                }`}
              >
                <Icon
                  size={19}
                  strokeWidth={isActive ? 2.5 : 2}
                  className={isActive ? "text-[var(--brand-accent,#f97316)]" : "text-stone-500 dark:text-stone-400"}
                />
              </div>
              <span className="text-[10px] tracking-tight leading-tight mt-0.5">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
