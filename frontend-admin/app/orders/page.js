import { Suspense } from "react";
import OrdersClient from "./OrdersClient";

export const metadata = {
  title: "Order Command Center",
  description: "Track and fulfill incoming restaurant orders in real-time.",
};

export default function RestaurantOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-stone-600 dark:text-stone-300 font-mono">
          Loading Order Command Center...
        </div>
      }
    >
      <OrdersClient />
    </Suspense>
  );
}

