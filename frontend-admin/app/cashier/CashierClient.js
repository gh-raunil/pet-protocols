"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import CashierWorkspace from "@/components/workspaces/CashierWorkspace";
import FeatureGuard from "@/components/auth/FeatureGuard";

export default function CashierClient() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?callbackUrl=/cashier");
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-stone-500 dark:text-stone-400">
          <RefreshCw size={24} className="animate-spin text-emerald-500" />
          <span className="text-xs font-semibold">
            {status === "unauthenticated"
              ? "Redirecting to login..."
              : "Verifying session..."}
          </span>
        </div>
      </div>
    );
  }

  const restaurantName = session?.user?.restaurantName || "";

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
      <FeatureGuard featureKey="cashier" featureName="POS Cashier Terminal">
        <CashierWorkspace restaurantName={restaurantName} />
      </FeatureGuard>
    </div>
  );
}
