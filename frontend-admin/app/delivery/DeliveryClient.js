"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import DeliveryWorkspace from "@/components/workspaces/DeliveryWorkspace";
import FeatureGuard from "@/components/auth/FeatureGuard";
import CustomSpinner from "@/components/ui/CustomSpinner";

export default function DeliveryClient() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?callbackUrl=/delivery");
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
        <CustomSpinner
          size="md"
          label={status === "unauthenticated" ? "Redirecting to login..." : "Verifying session..."}
        />
      </div>
    );
  }

  const restaurantName = session?.user?.restaurantName || "";

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
      <FeatureGuard featureKey="delivery" featureName="Delivery Operations">
        <DeliveryWorkspace restaurantName={restaurantName} />
      </FeatureGuard>
    </div>
  );
}
