"use client";

import { useEffect, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import { performLogout } from "@/lib/logoutHelper";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Users,
  LogOut,
  ArrowRight,
  Edit3,
  X,
  Save,
  Phone,
  Volume2,
  Camera,
  Upload,
  Trash2,
  List,
  ShoppingBag,
  IndianRupee,
  User,
} from "lucide-react";
import { CHIME_OPTIONS, getSavedChime, setSavedChime, playChime } from "@/lib/soundChimes";

export default function RestaurantAdminProfileClient() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const fileInputRef = useRef(null);
  const toastTimeoutRef = useRef(null);

  const [onDuty, setOnDuty] = useState(true);
  const [activeTab, setActiveTab] = useState("roster");
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("Profile settings updated successfully!");
  const [toastType, setToastType] = useState("success");
  const [selectedChime, setSelectedChime] = useState("bell");
  const [saving, setSaving] = useState(false);

  // Profile data
  const [profileData, setProfileData] = useState({
    name: "",
    phone: "",
    roleTitle: "Branch Operations Lead",
    image: "",
    soundAlerts: true,
  });
  const profileDataRef = useRef(profileData);
  useEffect(() => {
    profileDataRef.current = profileData;
  }, [profileData]);

  const showToastNotification = (type, message) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastType(type);
    setToastMessage(message);
    setShowToast(true);
    toastTimeoutRef.current = setTimeout(() => {
      setShowToast(false);
      toastTimeoutRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0,
    todayOrders: 0,
    todayRevenue: 0,
  });

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    setSelectedChime(getSavedChime());
    if (typeof window !== "undefined") {
      try {
        const savedAlerts = localStorage.getItem("pet_kitchen_sound_alerts");
        if (savedAlerts !== null) {
          setProfileData((prev) => ({ ...prev, soundAlerts: savedAlerts === "true" }));
        }
      } catch {
        // Ignore storage read errors
      }
    }
  }, []);

  // Fetch persisted profile from backend
  useEffect(() => {
    if (!session?.user) return;
    const controller = new AbortController();
    let isMounted = true;

    async function loadBackendProfile() {
      const isStaffUser = session?.user?.role === "staff";
      const storageKey = isStaffUser
        ? `pet_protocols_staff_profile_${session?.user?.id || session?.user?.email || "staff"}`
        : "pet_protocols_manager_profile";

      try {
        const res = await fetch("/api/restaurant/profile", { signal: controller.signal });
        if (!isMounted || controller.signal.aborted) return;
        if (res.ok) {
          const ct = res.headers.get("content-type") || "";
          const data = ct.includes("application/json") ? await res.json() : null;
          if (!isMounted || controller.signal.aborted) return;
          if (data?.success && data.user) {
            setProfileData((prev) => ({
              ...prev,
              name: data.user.name || prev.name || session?.user?.name || (isStaffUser ? "Staff Member" : "Kitchen Admin"),
              phone: data.user.phone || prev.phone,
              roleTitle: data.user.roleTitle || (isStaffUser ? (session?.user?.staffRoles?.[0] || session?.user?.staffRole || "Staff") : prev.roleTitle),
              image: data.user.image || "",
            }));
            return;
          }
        }
      } catch (err) {
        if (err?.name === "AbortError" || !isMounted) return;
        // fallback to session/local storage
      }

      if (!isMounted || controller.signal.aborted) return;
      if (session?.user) {
        let stored = null;
        try {
          stored = localStorage.getItem(storageKey);
        } catch {
          stored = null;
        }
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            setProfileData((prev) => ({ ...prev, ...parsed }));
          } catch (e) {}
        } else {
          setProfileData((prev) => ({
            ...prev,
            name: session.user.name || (isStaffUser ? "Staff Member" : "Kitchen Admin"),
            image: session.user.image || "",
            roleTitle: isStaffUser ? (session.user.staffRoles?.[0] || session.user.staffRole || "Staff") : "Branch Operations Lead",
          }));
        }
      }
    }

    loadBackendProfile();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [session]);

  // Fetch restaurant stats
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    let isMounted = true;

    async function fetchStats() {
      try {
        const res = await fetch("/api/restaurant/stats", { signal: controller.signal });
        if (!isMounted || controller.signal.aborted || !res.ok) return;
        const ct = res.headers.get("content-type") || "";
        if (!ct.includes("application/json")) return;
        const data = await res.json();
        if (!isMounted || controller.signal.aborted) return;
        if (data?.success && data.stats) {
          setStats(data.stats);
        }
      } catch (err) {
        if (err?.name === "AbortError" || !isMounted) return;
        console.error("Failed to load restaurant stats", err);
      }
    }
    fetchStats();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [session]);

  function handleChimeChange(chimeId) {
    setSelectedChime(chimeId);
    setSavedChime(chimeId);
    playChime(chimeId, 1.0);
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      showToastNotification("error", "Only JPEG, PNG, and WebP images are supported.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToastNotification("error", "Image size should be less than 5MB.");
      return;
    }

    const latestProfile = profileDataRef.current;
    const previousImage = latestProfile.image;

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("purpose", "avatar");

      const uploadRes = await fetch("/api/restaurant/upload", {
        method: "POST",
        body: formData,
      });
      const uploadCt = uploadRes.headers.get("content-type") || "";
      const uploadData = uploadCt.includes("application/json") ? await uploadRes.json() : null;
      if (!uploadRes.ok || !uploadData?.success || !uploadData?.imageUrl) {
        throw new Error(uploadData?.message || "Failed to upload profile photo.");
      }

      const imageUrl = uploadData.imageUrl;
      setProfileData((prev) => ({ ...prev, image: imageUrl }));

      const res = await fetch("/api/restaurant/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: latestProfile.name || session?.user?.name,
          phone: latestProfile.phone,
          roleTitle: latestProfile.roleTitle,
          image: imageUrl,
        }),
      });

      const ct = res.headers.get("content-type") || "";
      const data = ct.includes("application/json") ? await res.json() : null;
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || "Failed to update profile photo.");
      }

      const isStaffUser = session?.user?.role === "staff";
      const storageKey = isStaffUser
        ? `pet_protocols_staff_profile_${session?.user?.id || session?.user?.email || "staff"}`
        : "pet_protocols_manager_profile";

      try {
        const currentLocal = JSON.parse(localStorage.getItem(storageKey) || "{}");
        const updated = { ...currentLocal, ...profileDataRef.current, image: imageUrl, email: session?.user?.email };
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("pet_protocols_profile_updated", {
            detail: {
              image: imageUrl,
              isStaff: isStaffUser,
              email: session?.user?.email,
              userId: session?.user?.id,
            },
          })
        );
      }

      showToastNotification("success", "Profile photo updated successfully!");
    } catch (err) {
      console.error("Failed to auto-save profile photo:", err);
      setProfileData((prev) => ({ ...prev, image: previousImage }));
      showToastNotification("error", err?.message || "Failed to update profile photo.");
    }
  }

  async function handleRemoveImage() {
    const previousImage = profileDataRef.current.image;
    setProfileData((prev) => ({ ...prev, image: "" }));

    try {
      const res = await fetch("/api/restaurant/profile", {
        method: "DELETE",
      });
      const ct = res.headers.get("content-type") || "";
      const data = ct.includes("application/json") ? await res.json() : null;
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || "Failed to remove profile photo.");
      }

      const isStaffUser = session?.user?.role === "staff";
      const storageKey = isStaffUser
        ? `pet_protocols_staff_profile_${session?.user?.id || session?.user?.email || "staff"}`
        : "pet_protocols_manager_profile";

      try {
        const currentLocal = JSON.parse(localStorage.getItem(storageKey) || "{}");
        const updated = { ...currentLocal, ...profileDataRef.current, image: "", email: session?.user?.email };
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("pet_protocols_profile_updated", {
            detail: {
              image: "",
              isStaff: isStaffUser,
              email: session?.user?.email,
              userId: session?.user?.id,
            },
          })
        );
      }

      showToastNotification("success", "Profile photo removed successfully!");
    } catch (err) {
      console.error("Failed to remove profile photo:", err);
      setProfileData((prev) => ({ ...prev, image: previousImage }));
      showToastNotification("error", err?.message || "Failed to remove profile photo.");
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/restaurant/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileData.name,
          phone: profileData.phone,
          roleTitle: profileData.roleTitle,
          image: profileData.image,
        }),
      });
      const ct = res.headers.get("content-type") || "";
      const data = ct.includes("application/json") ? await res.json() : null;
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || "Failed to save profile changes.");
      }

      const isStaffUser = session?.user?.role === "staff";
      const storageKey = isStaffUser
        ? `pet_protocols_staff_profile_${session?.user?.id || session?.user?.email || "staff"}`
        : "pet_protocols_manager_profile";

      try {
        localStorage.setItem(storageKey, JSON.stringify({ ...profileData, email: session?.user?.email }));
        localStorage.setItem("pet_kitchen_sound_alerts", profileData.soundAlerts ? "true" : "false");
      } catch {
        // Ignore storage quota errors
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("pet_protocols_profile_updated", {
            detail: {
              image: profileData.image,
              isStaff: isStaffUser,
              email: session?.user?.email,
              userId: session?.user?.id,
            },
          })
        );
      }

      if (typeof update === "function") {
        try {
          await update();
        } catch (err) {
          console.error("Session update failed:", err);
        }
      }

      setIsEditModalOpen(false);
      showToastNotification("success", isStaffUser ? "Staff profile saved successfully!" : "Manager profile saved successfully!");
    } catch (err) {
      console.error("Save profile error:", err);
      showToastNotification("error", err?.message || "Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  }

  const isStaff = session?.user?.role === "staff";
  const restaurantName = session?.user?.restaurantName || "Partner Kitchen";
  const managerName = profileData.name || session?.user?.name || (isStaff ? "Staff Member" : "Kitchen Admin");
  const managerEmail = session?.user?.email || (isStaff ? "staff@yourkitchen.com" : "manager@yourkitchen.com");
  const userInitial = (managerName?.trim()?.charAt(0) || (isStaff ? "S" : "M")).toUpperCase();

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto font-jakarta space-y-6">
      {/* Toast Alert */}
      {showToast && (
        <div
          role={toastType === "error" ? "alert" : "status"}
          className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 sm:right-6 z-50 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-bold animate-fade-in ${
            toastType === "error" ? "bg-rose-600" : "bg-emerald-600"
          }`}
        >
          <CheckCircle2 size={16} /> {toastMessage}
        </div>
      )}

      {/* ── PROFESSIONAL PROFILE HERO CARD ─────────────────────────────── */}
      <div className="bg-white/95 dark:bg-[#10141f]/90 backdrop-blur-md border border-stone-100 dark:border-white/10 rounded-3xl p-5 sm:p-7 shadow-xs dark:shadow-xl">
        {/* User Identity & Avatar (Horizontal on mobile and desktop) */}
        <div className="flex flex-row items-start gap-4 sm:gap-5">
          {/* Avatar with Camera upload trigger */}
          <div className="relative group shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-[#eefbf4] dark:bg-emerald-950/20 border border-[#a7f3d0] dark:border-emerald-500/30 flex items-center justify-center overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              title="Click to change profile photo"
              aria-label="Change profile photo"
            >
              {profileData.image ? (
                <img
                  src={profileData.image}
                  alt={managerName}
                  className="w-full h-full object-cover rounded-3xl"
                />
              ) : (
                <span className="font-extrabold text-3xl sm:text-4xl text-[#059669] dark:text-emerald-400">
                  {userInitial}
                </span>
              )}
            </button>

            {/* Upload badge button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 p-2 rounded-xl text-white shadow-sm bg-[#009b63] hover:bg-[#008756] border-2 border-white dark:border-[#10141f] transition cursor-pointer"
              title="Change Profile Photo"
            >
              <Camera size={13} />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </div>

          {/* Details */}
          <div className="space-y-1 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#eefbf4] dark:bg-emerald-950/30 text-[#059669] dark:text-emerald-400 border border-[#bbf7d0] dark:border-emerald-500/30">
              <User size={13} className="text-[#059669] dark:text-emerald-400" />
              <span>{profileData.roleTitle || (isStaff ? "Staff Member" : "Branch Operations Lead")}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-white mt-1">
              {managerName}
            </h1>
            <p className="text-stone-500 dark:text-stone-400 text-xs sm:text-sm font-medium break-all">
              {managerEmail}
            </p>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#ff6a1f]">
              <span className="w-2 h-2 rounded-full bg-[#ff6a1f]" />
              <span>{restaurantName}</span>
            </div>
            <p className="text-stone-500 dark:text-stone-400 text-xs flex items-center gap-1.5 pt-0.5">
              <Phone size={12} className="text-stone-500 dark:text-stone-400" />
              <span>{profileData.phone}</span>
            </p>

            {/* Profile Image Remove Option if photo exists */}
            {profileData.image && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 text-xs font-semibold border border-rose-200 dark:border-rose-500/30 transition shadow-2xs cursor-pointer"
                  title="Remove profile picture"
                >
                  <Trash2 size={12} />
                  <span>Remove Photo</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3 Action Buttons Row */}
        <div className="flex flex-wrap sm:grid sm:grid-cols-3 gap-2 sm:gap-3 mt-6">
          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="flex-1 min-w-[120px] sm:min-w-0 flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border border-stone-200/90 dark:border-white/10 hover:border-orange-500 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs font-bold transition shadow-2xs active:scale-95 cursor-pointer"
          >
            <Edit3 size={14} className="text-[#ff6a1f] shrink-0" />
            <span className="truncate">Edit Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setOnDuty(!onDuty)}
            className={`flex-1 min-w-[120px] sm:min-w-0 flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl text-xs font-bold uppercase transition border shadow-2xs active:scale-95 cursor-pointer ${
              onDuty
                ? "bg-[#eefbf4] dark:bg-emerald-950/30 text-[#059669] dark:text-emerald-400 border-[#bbf7d0] dark:border-emerald-500/30"
                : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700"
            }`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${onDuty ? "bg-[#059669] dark:bg-emerald-400" : "bg-stone-400"}`} />
            <span className="whitespace-nowrap">{onDuty ? "ON DUTY" : "STANDBY"}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              try {
                await performLogout({ redirect: false });
              } catch (e) {}
              window.location.href = "/login";
            }}
            className="flex-1 min-w-[120px] sm:min-w-0 flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border border-[#fecdd3] dark:border-rose-500/30 bg-[#fff1f2] dark:bg-rose-950/30 text-[#e11d48] dark:text-rose-400 font-bold text-xs uppercase tracking-wider transition active:scale-95 shadow-2xs cursor-pointer"
            title="End session"
          >
            <LogOut size={13} className="shrink-0" />
            <span className="whitespace-nowrap">EXIT SHIFT</span>
          </button>
        </div>
      </div>

      {/* ── METRICS SUMMARY CARD (Separate card with icon badges) ────────────────── */}
      <div className="bg-white/95 dark:bg-[#10141f]/90 backdrop-blur-md border border-stone-100 dark:border-white/10 rounded-3xl p-5 sm:p-6 shadow-xs dark:shadow-xl mt-4 sm:mt-5 mb-8">
        <div className="grid grid-cols-1 min-[380px]:grid-cols-3 divide-y min-[380px]:divide-y-0 min-[380px]:divide-x divide-stone-100 dark:divide-white/10 text-center">
          <div className="py-3 min-[380px]:py-0 px-1 sm:px-2 flex flex-col items-center">
            <div className="w-10 h-10 rounded-2xl bg-[#eefbf4] dark:bg-emerald-500/10 text-[#059669] dark:text-emerald-400 flex items-center justify-center mb-2.5">
              <List size={18} />
            </div>
            <span className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 uppercase font-bold tracking-wider block">
              MENU DISHES
            </span>
            <p className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white mt-1 tabular-nums">
              {stats.totalProducts || stats.productsCount || 0}
            </p>
            <span className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 font-medium block mt-0.5">
              Total
            </span>
          </div>

          <div className="py-3 min-[380px]:py-0 px-1 sm:px-2 flex flex-col items-center">
            <div className="w-10 h-10 rounded-2xl bg-[#eff6ff] dark:bg-blue-500/10 text-[#2563eb] dark:text-blue-400 flex items-center justify-center mb-2.5">
              <ShoppingBag size={18} />
            </div>
            <span className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 uppercase font-bold tracking-wider block">
              TOTAL ORDERS
            </span>
            <p className="text-xl sm:text-2xl font-black text-[#2563eb] dark:text-blue-400 mt-1 tabular-nums">
              {stats.totalOrders || stats.ordersCount || 0}
            </p>
            <span className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 font-medium block mt-0.5">
              Completed
            </span>
          </div>

          <div className="py-3 min-[380px]:py-0 px-1 sm:px-2 flex flex-col items-center">
            <div className="w-10 h-10 rounded-2xl bg-[#eefbf4] dark:bg-emerald-500/10 text-[#059669] dark:text-emerald-400 flex items-center justify-center mb-2.5">
              <IndianRupee size={18} />
            </div>
            <span className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 uppercase font-bold tracking-wider block">
              TOTAL REVENUE
            </span>
            <p className="text-xl sm:text-2xl font-black text-[#059669] dark:text-emerald-400 mt-1 tabular-nums break-all">
              ₹{stats.totalRevenue || 0}
            </p>
            <span className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 font-medium block mt-0.5">
              Earned
            </span>
          </div>
        </div>
      </div>

      {/* ── SECTION TABS ─────────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-stone-200/80 dark:border-white/10 pb-3 mb-8 overflow-x-auto scrollbar-none">
        {[
          { id: "roster", label: "Shift Roster" },
          { id: "audio", label: "Audio & Alerts" },
          { id: "tools", label: "Quick Navigation" },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-orange-500 text-white shadow-md shadow-orange-500/25"
                : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white border border-stone-200/80 dark:border-white/10"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB 1: SHIFT ROSTER ──────────────────────────────────── */}
      {activeTab === "roster" && (
        <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-stone-900 dark:text-white flex items-center gap-2">
              <Users size={16} className="text-orange-500" /> Kitchen Station Delegation
            </h3>
            <span className="text-xs text-stone-500 dark:text-stone-400 font-mono">
              3 Stations Active
            </span>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-[#C2410C] dark:text-orange-400 font-bold text-xs flex items-center justify-center shrink-0">
                  MGR
                </div>
                <div>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                    {managerName}
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {profileData.roleTitle} (You)
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 uppercase">
                Active
              </span>
            </div>

            <div className="p-4 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center shrink-0">
                  CHEF
                </div>
                <div>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                    Station 1: Hot Kitchen & Grills
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Prep, baking, and primary ticket execution
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 uppercase">
                On-Duty
              </span>
            </div>

            <div className="p-4 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold text-xs flex items-center justify-center shrink-0">
                  DSP
                </div>
                <div>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                    Station 2: Tamper Packaging & Dispatch
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Security seal, temp verification, rider handoff
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 uppercase">
                On-Duty
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: AUDIO & CHIME PREFERENCES ───────────────────────── */}
      {activeTab === "audio" && (
        <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-stone-900 dark:text-white flex items-center gap-2">
                <Volume2 size={16} className="text-orange-500" /> Kitchen Order Sound Chimes
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Customize the high-priority chime alert that rings across all pages when a customer places an order.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            {CHIME_OPTIONS.map((c) => (
              <div
                key={c.id}
                className={`p-4 rounded-xl border transition flex items-center justify-between gap-2 ${
                  selectedChime === c.id
                    ? "bg-orange-500/10 border-orange-500 text-stone-900 dark:text-white"
                    : "bg-stone-50 dark:bg-white/5 border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:border-orange-500/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleChimeChange(c.id)}
                  aria-pressed={selectedChime === c.id}
                  className="text-left flex-1 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-lg"
                >
                  <div className="text-xs font-bold flex items-center gap-2">
                    {c.label}
                    {selectedChime === c.id && (
                      <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    {c.desc}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleChimeChange(c.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-orange-500/20 text-orange-600 dark:text-orange-400 font-bold text-xs hover:bg-orange-500/30 transition shrink-0 cursor-pointer"
                >
                  🔊 Play
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 3: QUICK NAVIGATION ──────────────────────────────── */}
      {activeTab === "tools" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/dashboard"
            className="p-5 rounded-2xl bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 hover:border-orange-500 transition group flex items-center justify-between shadow-xs"
          >
            <div>
              <span className="text-xs text-orange-600 dark:text-orange-400 font-bold uppercase block mb-1">Kitchen Overview</span>
              <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-orange-500 transition">
                Branch Dashboard & KPI Stats
              </h4>
            </div>
            <ArrowRight size={16} className="text-stone-500 dark:text-stone-400 group-hover:text-orange-500 transition" />
          </Link>

          <Link
            href="/orders"
            className="p-5 rounded-2xl bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 hover:border-orange-500 transition group flex items-center justify-between shadow-xs"
          >
            <div>
              <span className="text-xs text-blue-600 dark:text-blue-400 font-bold uppercase block mb-1">Live KDS Terminal</span>
              <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-orange-500 transition">
                Manage Incoming Kitchen Orders
              </h4>
            </div>
            <ArrowRight size={16} className="text-stone-500 dark:text-stone-400 group-hover:text-orange-500 transition" />
          </Link>

          <Link
            href="/products"
            className="p-5 rounded-2xl bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 hover:border-orange-500 transition group flex items-center justify-between shadow-xs"
          >
            <div>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold uppercase block mb-1">Menu Management</span>
              <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-orange-500 transition">
                Edit Dishes, Prices & Stock
              </h4>
            </div>
            <ArrowRight size={16} className="text-stone-500 dark:text-stone-400 group-hover:text-orange-500 transition" />
          </Link>

          <Link
            href="/settings"
            className="p-5 rounded-2xl bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 hover:border-orange-500 transition group flex items-center justify-between shadow-xs"
          >
            <div>
              <span className="text-xs text-stone-600 dark:text-stone-400 font-bold uppercase block mb-1">Branch Settings</span>
              <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-orange-500 transition">
                Configure Contact & Appearance
              </h4>
            </div>
            <ArrowRight size={16} className="text-stone-500 dark:text-stone-400 group-hover:text-orange-500 transition" />
          </Link>
        </div>
      )}

      {/* ── EDIT MANAGER PROFILE MODAL ────────────────────────────── */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white dark:bg-[#10141f] border border-stone-200 dark:border-white/10 rounded-2xl sm:rounded-3xl max-w-lg w-full shadow-2xl relative max-h-[90vh] flex flex-col overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-stone-100 dark:border-white/10 shrink-0 bg-white dark:bg-[#10141f]">
              <div className="flex items-center gap-2">
                <Edit3 size={18} className="text-orange-500" />
                <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white">
                  Edit Manager Profile
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
                {/* Profile Picture Upload Section */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-2">
                    Admin Profile Picture
                  </label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-orange-500/10 border-2 border-orange-500/30 overflow-hidden flex items-center justify-center shrink-0">
                      {profileData.image ? (
                        <img
                          src={profileData.image}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-extrabold text-xl text-orange-500">
                          {userInitial}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-500 font-bold text-xs cursor-pointer transition">
                          <Upload size={13} /> Upload Photo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                        {profileData.image && (
                          <button
                            type="button"
                            onClick={() => setProfileData((prev) => ({ ...prev, image: "" }))}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-bold text-xs cursor-pointer transition border border-rose-500/20"
                          >
                            <Trash2 size={13} /> Remove Photo
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Recommended: square JPG or PNG, max 2MB
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={profileData.name}
                    onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                    placeholder="e.g. Shivam"
                    className="w-full px-4 py-2.5 rounded-xl bg-stone-50 dark:bg-black/50 border border-stone-200 dark:border-white/10 text-sm text-stone-900 dark:text-white outline-none focus:border-orange-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                    Contact Phone Number
                  </label>
                  <input
                    type="text"
                    required
                    value={profileData.phone}
                    onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-2.5 rounded-xl bg-stone-50 dark:bg-black/50 border border-stone-200 dark:border-white/10 text-sm text-stone-900 dark:text-white outline-none focus:border-orange-500 transition font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                    Operational Role / Station Title
                  </label>
                  <input
                    type="text"
                    required
                    value={profileData.roleTitle}
                    onChange={(e) => setProfileData({ ...profileData, roleTitle: e.target.value })}
                    placeholder="e.g. Branch Operations Lead"
                    className="w-full px-4 py-2.5 rounded-xl bg-stone-50 dark:bg-black/50 border border-stone-200 dark:border-white/10 text-sm text-stone-900 dark:text-white outline-none focus:border-orange-500 transition"
                  />
                </div>

                {/* Chime selector in modal */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                    Order Chime Alert Sound
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedChime}
                      onChange={(e) => handleChimeChange(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-stone-50 dark:bg-black/50 border border-stone-200 dark:border-white/10 text-xs font-semibold text-stone-800 dark:text-stone-200 outline-none focus:border-orange-500"
                    >
                      {CHIME_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id} className="bg-white dark:bg-[#11141f] text-stone-900 dark:text-white">
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => playChime(selectedChime, 1.0)}
                      className="px-3 py-2 rounded-xl bg-orange-500/10 text-orange-500 font-bold text-xs hover:bg-orange-500/20 transition shrink-0"
                    >
                      🔊 Test
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profileData.soundAlerts}
                      onChange={(e) => setProfileData({ ...profileData, soundAlerts: e.target.checked })}
                      className="w-4 h-4 rounded text-orange-500 focus:ring-orange-500 focus:ring-offset-0 bg-stone-100 dark:bg-stone-800 border-stone-300 dark:border-stone-700"
                    />
                    <span className="text-xs text-stone-700 dark:text-stone-300 font-medium">
                      Play audio chime on incoming pending orders
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-3.5 border-t border-stone-100 dark:border-white/10 shrink-0 bg-stone-50/90 dark:bg-[#0c0e17]/90 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold transition shadow-lg shadow-orange-500/20 flex items-center gap-1.5"
                >
                  <Save size={14} /> {saving ? "Saving..." : "Save Profile Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
