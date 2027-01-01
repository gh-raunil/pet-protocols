"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ShoppingBag,
  UtensilsCrossed,
  ShieldCheck,
  Settings,
  ArrowRight,
  LayoutDashboard,
  Layers,
} from "lucide-react";

export default function WorkspaceClient() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const role = session?.user?.role;
  const isLeadAdmin = role === "restaurant_admin" || role === "admin";
  const isStaff = role === "staff";
  const staffRoles = Array.isArray(session?.user?.staffRoles)
    ? session.user.staffRoles
    : session?.user?.staffRole
      ? [session.user.staffRole]
      : [];
  const isManager = isStaff && staffRoles.includes("Manager");
  const canAccessWorkspace = isLeadAdmin || isManager;

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?callbackUrl=/workspace");
    } else if (status === "authenticated" && !canAccessWorkspace) {
      router.replace(isStaff ? "/" : "/login?callbackUrl=/workspace");
    }
  }, [status, canAccessWorkspace, isStaff, router]);

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto font-jakarta">
        <div
          className="flex flex-col items-center justify-center min-h-[320px] rounded-2xl bg-white dark:bg-[var(--bg-card)] border border-stone-200/90 dark:border-white/10"
          role="status"
          aria-live="polite"
        >
          <div className="w-8 h-8 rounded-full border-2 border-orange-500/30 border-t-orange-500 animate-spin mb-3" />
          <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
            Loading operations hub...
          </p>
        </div>
      </div>
    );
  }

  if (!canAccessWorkspace) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto font-jakarta">
        <div
          className="flex flex-col items-center justify-center min-h-[320px] rounded-2xl bg-white dark:bg-[var(--bg-card)] border border-stone-200/90 dark:border-white/10 text-center px-6"
          role="alert"
        >
          <p className="text-base font-bold text-stone-900 dark:text-white">
            Restricted Area
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
            Redirecting you to your assigned station...
          </p>
        </div>
      </div>
    );
  }

  const restaurantName = session?.user?.restaurantName || "Partner Kitchen";

  const tools = [
    {
      title: "Live Orders Queue",
      desc: "Monitor incoming customer tickets and transition orders through preparation to dispatch.",
      icon: ShoppingBag,
      link: "/orders",
      actionText: "Open Orders",
    },
    {
      title: "Dishes & Menu Catalog",
      desc: "Manage dish prices, descriptions, categories, and real-time stock availability.",
      icon: UtensilsCrossed,
      link: "/products",
      actionText: "Manage Menu",
    },
    {
      title: "Kitchen Standards & SOPs",
      desc: "Review required preparation times, tamper-evident seals, and food safety SOPs.",
      icon: ShieldCheck,
      link: "/standards",
      actionText: "View Standards",
    },
    ...(isLeadAdmin
      ? [
          {
            title: "Branch Configuration",
            desc: "Configure kitchen operating hours, contact phone numbers, and branch address.",
            icon: Settings,
            link: "/settings",
            actionText: "Update Settings",
          },
        ]
      : []),
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 font-jakarta">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200/80 dark:border-white/10 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-700 dark:text-orange-400 text-xs font-bold mb-2 border border-orange-500/20">
            <Layers size={14} className="text-orange-600 dark:text-orange-400" />
            <span>OPERATIONAL WORKSPACE</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-stone-900 dark:text-white">
            Operations Hub
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-1">
            Operational tools and management stations for{" "}
            <span className="font-semibold text-orange-600 dark:text-orange-400">
              {restaurantName}
            </span>
            .
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition shadow-xs w-fit active:scale-95"
        >
          <LayoutDashboard size={14} />
          <span>Dashboard</span>
        </Link>
      </div>

      {/* Tools Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        {tools.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.link}
              href={t.link}
              className="bg-white dark:bg-[var(--bg-card)] border border-stone-200/90 dark:border-white/10 rounded-2xl p-6 shadow-xs flex flex-col justify-between min-h-[44px] hover:border-orange-500/40 focus-visible:outline-2 focus-visible:outline-orange-500 transition group"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center mb-4 font-bold">
                  <Icon size={20} />
                </div>
                <h2 className="text-base font-bold text-stone-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                  {t.title}
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1.5 leading-relaxed">
                  {t.desc}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-stone-100 dark:border-white/5 flex items-center justify-between">
                <span className="text-xs font-bold text-orange-600 dark:text-orange-400 group-hover:text-orange-700 dark:group-hover:text-orange-300 flex items-center gap-1.5 transition">
                  <span>{t.actionText}</span>
                  <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
