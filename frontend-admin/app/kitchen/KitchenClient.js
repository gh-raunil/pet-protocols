"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import KitchenWorkspace from "@/components/workspaces/KitchenWorkspace";
import FeatureGuard from "@/components/auth/FeatureGuard";

export default function KitchenClient() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/kitchen");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
        <div className="flex flex-col items-center justify-center py-24 text-stone-500 dark:text-stone-400">
          <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm font-medium">Verifying kitchen session...</p>
        </div>
      </div>
    );
  }

  if (status !== "authenticated") {
    return null;
  }

  const restaurantName = session?.user?.restaurantName || "";

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
      <FeatureGuard featureKey="kitchen" featureName="Kitchen Display System">
        <KitchenWorkspace restaurantName={restaurantName} />
      </FeatureGuard>
    </div>
  );
}
