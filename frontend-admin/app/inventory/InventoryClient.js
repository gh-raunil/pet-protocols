"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import InventoryWorkspace from "@/components/workspaces/InventoryWorkspace";
import FeatureGuard from "@/components/auth/FeatureGuard";

export default function InventoryClient() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/inventory");
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="flex flex-col items-center gap-3 text-stone-500 dark:text-stone-400">
            <div
              className="w-8 h-8 rounded-full border-2 border-orange-600 border-t-transparent animate-spin"
              role="status"
              aria-label="Loading"
            />
            <p className="text-xs font-semibold">
              {status === "unauthenticated" ? "Redirecting to login..." : "Checking session..."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const restaurantName = session?.user?.restaurantName || "";

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
      <FeatureGuard featureKey="inventory" featureName="Inventory & Stock Management">
        <InventoryWorkspace restaurantName={restaurantName} />
      </FeatureGuard>
    </div>
  );
}
