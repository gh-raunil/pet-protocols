"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import FeedbackWorkspace from "@/components/workspaces/FeedbackWorkspace";

export default function FeedbackClient() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/feedback");
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-12 text-center space-y-3">
          <div className="w-8 h-8 border-3 border-[var(--brand-accent)] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[var(--text-muted)]">Verifying session...</p>
        </div>
      </div>
    );
  }

  const restaurantName = session?.user?.restaurantName || "";

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto font-jakarta">
      <FeedbackWorkspace restaurantName={restaurantName} />
    </div>
  );
}
