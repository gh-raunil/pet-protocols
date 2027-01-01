"use client";

import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import Tooltip from "@/components/ui/Tooltip";
import {
  UtensilsCrossed,
  Search,
  RefreshCw,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";

export default function AvailabilityClient() {
  const { status } = useSession();
  const router = useRouter();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // "all", "available", "sold_out"
  const [updatingId, setUpdatingId] = useState(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/products/availability");
    }
  }, [status, router]);

  const loadProducts = useCallback(async (isSilent = false) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setError(null);
      if (!isSilent) setLoading(true);
      else setRefreshing(true);

      const res = await fetch("/api/restaurant/products", {
        signal: controller.signal,
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        throw new Error(data?.message || `Failed to load menu dishes (HTTP ${res.status})`);
      }

      if (!data?.success || !Array.isArray(data.products)) {
        throw new Error(data?.message || "Unexpected response while loading menu dishes.");
      }

      if (!controller.signal.aborted) {
        setProducts(data.products);
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      console.error("Load products error:", err);
      setError(err?.message || "Could not load menu dishes. Please try again.");
    } finally {
      if (abortControllerRef.current === controller) {
        setLoading(false);
        setRefreshing(false);
        abortControllerRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    loadProducts();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [status, loadProducts]);

  async function toggleAvailability(product) {
    try {
      setUpdatingId(product._id);
      const newAvailability = !product.isAvailable;
      const res = await fetch(`/api/restaurant/products/${product._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: newAvailability }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok || !data?.success) {
        toast.error(data?.message || `Failed to update dish availability (HTTP ${res.status})`);
        return;
      }

      setProducts((prev) =>
        prev.map((p) => (p._id === product._id ? { ...p, isAvailable: newAvailability } : p))
      );
      toast.success(`"${product.name}" is now ${newAvailability ? "Available" : "Sold Out"}`);
    } catch (err) {
      console.error("Update availability error:", err);
      toast.error("Failed to update dish availability");
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (filterStatus === "available" && !p.isAvailable) return false;
      if (filterStatus === "sold_out" && p.isAvailable) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      );
    });
  }, [products, filterStatus, searchQuery]);

  const availableCount = products.filter((p) => p.isAvailable).length;
  const soldOutCount = products.filter((p) => !p.isAvailable).length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 font-jakarta">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                href="/products"
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
              >
                <ArrowLeft size={13} />
                <span>Back to Menu</span>
              </Link>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white tracking-tight">
              Menu Availability
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
              Choose which dishes customers can order right now.
            </p>
          </div>

          <Tooltip content="Refresh menu dishes from the restaurant database" placement="left">
            <button
              onClick={() => loadProducts(true)}
              disabled={refreshing || loading}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-white/5 border border-stone-200 dark:border-white/10 text-xs font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-white/10 transition shadow-2xs cursor-pointer"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              <span>Sync Dishes</span>
            </button>
          </Tooltip>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-3 shadow-xs">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search dishes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-xs sm:text-sm text-stone-900 dark:text-white placeholder-stone-400 focus:outline-hidden focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            {[
              { id: "all", label: `All (${products.length})` },
              { id: "available", label: `Available (${availableCount})` },
              { id: "sold_out", label: `Sold Out (${soldOutCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterStatus(tab.id)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  filterStatus === tab.id
                    ? "bg-orange-500 text-white shadow-xs"
                    : "bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-white/10"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dishes List */}
        {loading ? (
          <div className="py-20 text-center text-stone-500 dark:text-stone-400 text-sm">
            <RefreshCw className="w-7 h-7 text-orange-500 animate-spin mx-auto mb-2" />
            <span>Loading menu dishes...</span>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 rounded-2xl p-6 text-center space-y-3"
          >
            <AlertCircle className="w-7 h-7 text-rose-600 dark:text-rose-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-rose-700 dark:text-rose-300">
                Unable to load menu dishes
              </p>
              <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            </div>
            <button
              onClick={() => loadProducts(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-12 text-center text-stone-500 dark:text-stone-400 text-xs">
            No dishes found matching your search.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredProducts.map((product) => {
              const isUpdating = updatingId === product._id;
              const isAvailable = product.isAvailable;

              return (
                <div
                  key={product._id}
                  className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 shadow-xs flex items-center justify-between gap-3 hover:border-stone-300 dark:hover:border-white/20 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 shrink-0">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500";
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-stone-400">
                          <UtensilsCrossed size={16} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                          {product.name}
                        </h3>
                        {product.type && (
                          <span
                            className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded shrink-0 ${
                              product.type === "veg"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                : "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20"
                            }`}
                          >
                            {product.type}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        <span>{product.category || "Main"}</span>
                        <span>•</span>
                        <span className="font-bold text-stone-700 dark:text-stone-300">
                          ₹{(product.price || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status & Action */}
                  <div className="flex items-center gap-3 shrink-0">
                    <Tooltip content={isAvailable ? "This dish is active and available for customer ordering" : "This dish is temporarily unavailable for ordering"} placement="top">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold cursor-help ${
                          isAvailable
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                            : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30"
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isAvailable ? "bg-emerald-500" : "bg-rose-500"}`} />
                        <span>{isAvailable ? "Available" : "Sold Out"}</span>
                      </span>
                    </Tooltip>

                    <Tooltip
                      content={
                        isAvailable
                          ? "Temporarily 86 / pause this dish so customers cannot order it during this shift"
                          : "Mark this dish as back in stock and allow customer ordering immediately"
                      }
                      placement="left"
                    >
                      <button
                        onClick={() => toggleAvailability(product)}
                        disabled={isUpdating}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer disabled:opacity-50 ${
                          isAvailable
                            ? "bg-rose-50 hover:bg-rose-100 text-rose-600 dark:text-rose-400 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 border border-rose-500/20"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                        }`}
                      >
                        {isAvailable ? "Mark Sold Out" : "Make Available"}
                      </button>
                    </Tooltip>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}
