"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import Tooltip from "@/components/ui/Tooltip";
import {
  Truck,
  Package,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  User,
  Check,
  Navigation,
  Radio,
  ShieldAlert,
  Compass,
  AlertTriangle,
  Power,
  Lock,
  Banknote,
  Wallet,
  FileSpreadsheet,
  BadgeCheck,
  Copy,
  ShieldCheck,
  KeyRound,
  X,
  Bike,
  ChefHat,
  MoreVertical,
  Maximize2,
  Minimize2,
} from "lucide-react";
import {
  useDeliveryGpsTransmitter,
  isPickupOrder,
} from "@/hooks/useDeliveryGpsTransmitter";
import { getOrderDistanceInfo, buildMapplsDirectionUrl } from "@/lib/geoDistance";
import DeliveryRouteMap from "./DeliveryRouteMap";

function isOrderCod(order) {
  if (!order) return false;
  const method = String(order.paymentMethod || "").toLowerCase();
  return method.includes("cod") || method.includes("cash");
}

function isCashCollected(order) {
  if (!order) return false;
  if (isOrderCod(order)) {
    return (
      order.status === "delivered" &&
      Boolean(order.codPaymentHandler?.collected || order.paymentStatus === "paid")
    );
  }
  return Boolean(order.paymentStatus === "paid" || order.paymentStatus === "test_paid");
}

export default function DeliveryWorkspace({ restaurantName = "" }) {
  const { data: session } = useSession();
  const userRole = session?.user?.role;
  const staffRoles = Array.isArray(session?.user?.staffRoles) ? session.user.staffRoles : [];
  const isLeadAdmin =
    userRole === "restaurant_admin" ||
    userRole === "admin" ||
    userRole === "lead_admin" ||
    userRole === "superadmin";
  const isManager = isLeadAdmin || staffRoles.includes("Manager");
  const currentStaffName = session?.user?.name || "Delivery Staff";
  const currentStaffPhone = session?.user?.phone || "";
  const currentStaffId = session?.user?.id || session?.user?._id;

  const [activeTab, setActiveTab] = useState("deliveries"); // "deliveries" | "cod_register"
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("active"); // "active", "preparing", "out_for_delivery", "delivered", "all"
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [expandedMapOrderIds, setExpandedMapOrderIds] = useState(new Set());
  const [enlargedOrderMapId, setEnlargedOrderMapId] = useState(null);
  const [moreMenuOrderId, setMoreMenuOrderId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const fetchAbortRef = useRef(null);
  const manuallyStoppedOrderIdsRef = useRef(new Set());

  // Handover Verification (OTP) Modal State
  const [handoverModalOrder, setHandoverModalOrder] = useState(null);
  const [handoverOtpCode, setHandoverOtpCode] = useState("");
  const [handoverSubmitting, setHandoverSubmitting] = useState(false);
  const [handoverError, setHandoverError] = useState("");
  const [handoverRemainingAttempts, setHandoverRemainingAttempts] = useState(null);

  const closeHandoverModal = useCallback(() => {
    if (handoverSubmitting) return;
    setHandoverModalOrder(null);
    setHandoverOtpCode("");
    setHandoverError("");
    setHandoverRemainingAttempts(null);
  }, [handoverSubmitting]);

  useEffect(() => {
    if (!handoverModalOrder) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closeHandoverModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handoverModalOrder, closeHandoverModal]);

  const handleVerifyHandoverModal = async (e) => {
    if (e) e.preventDefault();
    if (!handoverModalOrder) return;
    const sanitizedCode = handoverOtpCode.trim();
    if (sanitizedCode.length !== 4 || !/^\d{4}$/.test(sanitizedCode)) {
      setHandoverError("Please enter the complete 4-digit code provided by the customer.");
      return;
    }

    setHandoverSubmitting(true);
    setHandoverError("");

    try {
      const order = handoverModalOrder;
      const isCod = isOrderCod(order);
      const isCollected = isCashCollected(order);
      const amount = Number(order.totalAmount || 0);

      const payload = {
        otpCode: sanitizedCode,
        notes: "Delivered to customer following successful OTP handover verification",
      };

      if (isCod && !isCollected) {
        payload.codPaymentHandler = {
          id: currentStaffId,
          name: currentStaffName,
          phone: currentStaffPhone,
          amount: amount,
          collected: true,
          collectedAt: new Date(),
          settledWithManager: false,
        };
      }

      const res = await fetch(`/api/restaurant/orders/${order._id}/verify-handover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.order) {
        setOrders((prev) => prev.map((o) => (o._id === order._id ? data.order : o)));
        manuallyStoppedOrderIdsRef.current.delete(order._id);
        if (order.orderId) manuallyStoppedOrderIdsRef.current.delete(order.orderId);

        if (
          gpsTransmitter.activeOrderId === order._id ||
          gpsTransmitter.activeOrderId === order.orderId
        ) {
          gpsTransmitter.stopTracking("stopped");
        }

        toast.success("Handover verified! Order marked delivered.", { icon: "🎉" });
        setHandoverModalOrder(null);
        setHandoverOtpCode("");
        setHandoverError("");
        setHandoverRemainingAttempts(null);
      } else {
        setHandoverError(
          data.message || data.error || `Failed to verify handover code (HTTP ${res.status}).`
        );
        if (data.remainingAttempts !== undefined) {
          setHandoverRemainingAttempts(data.remainingAttempts);
        }
      }
    } catch (err) {
      setHandoverError("Network error while verifying handover. Please check connection and retry.");
    } finally {
      setHandoverSubmitting(false);
    }
  };

  const toggleDoorstepMap = (orderId) => {
    setExpandedMapOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
        setEnlargedOrderMapId((cur) => (cur === orderId ? null : cur));
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  const gpsTransmitter = useDeliveryGpsTransmitter();
  const [staffDeviceCoords, setStaffDeviceCoords] = useState(null);

  const stopGpsForOrder = useCallback(
    (order) => {
      if (order?._id) manuallyStoppedOrderIdsRef.current.add(order._id);
      if (order?.orderId) manuallyStoppedOrderIdsRef.current.add(order.orderId);
      gpsTransmitter.stopTracking("stopped");
    },
    [gpsTransmitter.stopTracking]
  );

  const startGpsForOrder = useCallback(
    (trackingId, order) => {
      if (trackingId) manuallyStoppedOrderIdsRef.current.delete(trackingId);
      if (order?._id) manuallyStoppedOrderIdsRef.current.delete(order._id);
      if (order?.orderId) manuallyStoppedOrderIdsRef.current.delete(order.orderId);
      gpsTransmitter.startTracking(trackingId, order);
    },
    [gpsTransmitter.startTracking]
  );

  // Auto-acquire and watch staff device geolocation ONLY for delivery staff (managers do not share live GPS)
  useEffect(() => {
    if (isManager || typeof window === "undefined" || !navigator.geolocation) return;

    let isCancelled = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!isCancelled && pos?.coords) {
          setStaffDeviceCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        }
      },
      (err) => console.warn("Staff device GPS prompt:", err?.message),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
    );

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!isCancelled && pos?.coords) {
          setStaffDeviceCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 }
    );

    return () => {
      isCancelled = true;
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {}
      }
    };
  }, [isManager]);

  const loadOrders = useCallback(async (isSilent = false) => {
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    try {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);
      setError("");

      const res = await fetch("/api/restaurant/orders", { signal: controller.signal });
      const data = await res.json().catch(() => null);
      if (controller.signal.aborted) return;

      if (!res.ok) {
        setError(data?.message || data?.error || `Failed to load delivery orders (HTTP ${res.status}).`);
        return;
      }

      if (data?.success && Array.isArray(data.orders)) {
        setOrders(data.orders);
      } else {
        setError(data?.message || data?.error || "Failed to load delivery orders.");
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      console.error("Delivery load error:", err);
      setError("Network error fetching live delivery tasks.");
    } finally {
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadOrders();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      loadOrders(true);
    }, 20000); // Polling every 20s while tab is visible

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadOrders(true);
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      clearInterval(interval);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
      }
    };
  }, [loadOrders]);

  // Teardown GPS if active tracked order gets marked delivered or cancelled elsewhere
  useEffect(() => {
    if (gpsTransmitter.activeOrderId && orders.length > 0) {
      const activeObj = orders.find(
        (o) => o._id === gpsTransmitter.activeOrderId || o.orderId === gpsTransmitter.activeOrderId
      );
      if (activeObj && (activeObj.status === "delivered" || activeObj.status === "cancelled")) {
        gpsTransmitter.stopTracking("stopped");
      }
    }
  }, [orders, gpsTransmitter.activeOrderId, gpsTransmitter.stopTracking]);


  async function updateOrderStatus(orderId, newStatus, extra = {}) {
    try {
      const currentOrder = orders.find((o) => o._id === orderId);

      // Handle COD cash collection when marking delivered
      let codExtra = {};
      if (newStatus === "delivered") {
        if (currentOrder && isOrderCod(currentOrder) && !isCashCollected(currentOrder)) {
          const amount = Number(currentOrder.totalAmount || 0);
          if (!confirm(`Confirm collecting ₹${amount.toFixed(2)} in cash from customer and marking order delivered?`)) {
            return;
          }
          codExtra = {
            paymentStatus: "paid",
            codPaymentHandler: {
              id: currentStaffId,
              name: currentStaffName,
              phone: currentStaffPhone,
              amount: amount,
              collected: true,
              collectedAt: new Date(),
              settledWithManager: false,
            },
          };
        }
      }

      setUpdatingId(orderId);
      const res = await fetch("/api/restaurant/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          status: newStatus,
          ...codExtra,
          ...extra,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        // Update locally
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, status: newStatus, ...codExtra, ...extra } : o))
        );

        if (newStatus === "delivered") {
          toast.success("Order marked delivered! Customer and Kitchen Manager notified.", { icon: "🎉" });
        }

        if (newStatus === "out_for_delivery") {
          toast.success("Order dispatched! Live GPS tracking activated for delivery.");
          if (!isManager && currentOrder && !isPickupOrder(currentOrder)) {
            startGpsForOrder(orderId, currentOrder);
          }
        } else if (newStatus === "delivered" || newStatus === "cancelled") {
          manuallyStoppedOrderIdsRef.current.delete(orderId);
          if (currentOrder?.orderId) manuallyStoppedOrderIdsRef.current.delete(currentOrder.orderId);
          // Teardown GPS when delivered or cancelled
          if (
            gpsTransmitter.activeOrderId === orderId ||
            (currentOrder && gpsTransmitter.activeOrderId === currentOrder.orderId)
          ) {
            gpsTransmitter.stopTracking("stopped");
          }
        }
      } else {
        toast.error(data.message || data.error || `Failed to update delivery status (HTTP ${res.status}).`);
      }
    } catch (err) {
      console.error("Update error:", err);
      toast.error("Network error updating delivery status.");
    } finally {
      setUpdatingId(null);
    }
  }


  async function handleCollectCash(order) {
    if (order.status !== "delivered") {
      toast.error("Please verify customer handover OTP first before collecting cash.");
      setHandoverModalOrder(order);
      setHandoverOtpCode("");
      setHandoverError("");
      setHandoverRemainingAttempts(null);
      return;
    }
    const amount = Number(order.totalAmount || 0);
    if (!confirm(`Confirm collecting ₹${amount.toFixed(2)} in cash from customer for order #${order.orderId || order._id}?`)) {
      return;
    }
    try {
      setUpdatingId(order._id);
      const res = await fetch("/api/restaurant/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order._id,
          paymentStatus: "paid",
          codPaymentHandler: {
            id: currentStaffId,
            name: currentStaffName,
            phone: currentStaffPhone,
            amount: amount,
            collected: true,
            collectedAt: new Date(),
            settledWithManager: false,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        toast.success(`₹${amount.toFixed(2)} cash collected! Cash recorded in hand.`);
        setOrders((prev) =>
          prev.map((o) =>
            o._id === order._id
              ? {
                  ...o,
                  paymentStatus: "paid",
                  codPaymentHandler: {
                    id: currentStaffId,
                    name: currentStaffName,
                    phone: currentStaffPhone,
                    amount: amount,
                    collected: true,
                    collectedAt: new Date().toISOString(),
                    settledWithManager: false,
                  },
                }
              : o
          )
        );
      } else {
        toast.error(data.message || data.error || `Failed to record cash collection (HTTP ${res.status}).`);
      }
    } catch (err) {
      console.error("Cash collection error:", err);
      toast.error("Network error recording cash collection.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleSettleCash(orderIds, staffName = "") {
    const ids = Array.isArray(orderIds) ? orderIds : [orderIds];
    if (!ids.length) return;
    const promptMsg = staffName
      ? `Confirm receiving cash handover from ${staffName} for ${ids.length} order(s)? This will mark the cash as settled and clear the driver's pending cash balance.`
      : `Confirm receiving cash handover for ${ids.length} order(s)?`;
    if (!confirm(promptMsg)) return;
    try {
      setUpdatingId(ids[0]);
      const res = await fetch("/api/restaurant/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderIds: ids,
          action: "settle_cod_cash",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        toast.success(data.message || "COD cash marked as settled with manager.", { icon: "🤝" });
        setOrders((prev) =>
          prev.map((o) =>
            ids.includes(o._id)
              ? {
                  ...o,
                  codPaymentHandler: {
                    ...(o.codPaymentHandler || {}),
                    settledWithManager: true,
                    settledAt: new Date().toISOString(),
                    settledBy: {
                      id: currentStaffId,
                      name: currentStaffName,
                    },
                  },
                }
              : o
          )
        );
      } else {
        toast.error(data.message || data.error || `Failed to settle cash (HTTP ${res.status}).`);
      }
    } catch (err) {
      console.error("Settle cash error:", err);
      toast.error("Network error settling cash.");
    } finally {
      setUpdatingId(null);
    }
  }

  // Helper: check if an order belongs to this particular staff member
  const isMyOrder = useCallback(
    (o) => {
      if (!o) return false;
      const staff = o.assignedDeliveryStaff;
      const handler = o.codPaymentHandler;

      if (currentStaffId) {
        if (staff?.id && String(staff.id) === String(currentStaffId)) return true;
        if (handler?.id && String(handler.id) === String(currentStaffId)) return true;
      }
      if (currentStaffPhone) {
        const cleanMy = String(currentStaffPhone).replace(/\D/g, "");
        if (cleanMy) {
          if (staff?.phone && String(staff.phone).replace(/\D/g, "") === cleanMy) return true;
          if (handler?.phone && String(handler.phone).replace(/\D/g, "") === cleanMy) return true;
        }
      }
      if (currentStaffName) {
        const sName = currentStaffName.toLowerCase().trim();
        if (sName) {
          if (staff?.name && staff.name.toLowerCase().trim() === sName) return true;
          if (handler?.name && handler.name.toLowerCase().trim() === sName) return true;
        }
      }
      return false;
    },
    [currentStaffId, currentStaffPhone, currentStaffName]
  );

  // Helper: check if order is explicitly in-progress/claimed by another named driver
  const isAssignedToOtherStaff = useCallback(
    (o) => {
      if (!o) return false;
      const staff = o.assignedDeliveryStaff;
      if (!staff || !staff.name) return false;
      const staffName = staff.name.toLowerCase().trim();
      if (staffName === "general delivery staff" || staffName === "delivery staff") return false;
      return !isMyOrder(o);
    },
    [isMyOrder]
  );

  // Auto-start live GPS tracking if delivery staff has an active transit order
  useEffect(() => {
    if (isManager || typeof window === "undefined" || !navigator.geolocation) return;
    if (gpsTransmitter.activeOrderId) return;
    if (
      gpsTransmitter.trackingStatus === "permission_denied" ||
      gpsTransmitter.trackingStatus === "unauthorized" ||
      gpsTransmitter.trackingStatus === "unsupported"
    ) {
      return;
    }

    const myActiveTransitOrder = orders.find(
      (o) =>
        o.status === "out_for_delivery" &&
        !isPickupOrder(o) &&
        isMyOrder(o) &&
        !manuallyStoppedOrderIdsRef.current.has(o._id) &&
        !(o.orderId && manuallyStoppedOrderIdsRef.current.has(o.orderId))
    );

    if (myActiveTransitOrder) {
      gpsTransmitter.startTracking(
        myActiveTransitOrder.orderId || myActiveTransitOrder._id,
        myActiveTransitOrder
      );
    }
  }, [
    orders,
    isManager,
    isMyOrder,
    gpsTransmitter.activeOrderId,
    gpsTransmitter.trackingStatus,
    gpsTransmitter.startTracking,
  ]);

  // Filtered orders: scoped so staff only sees unassigned pickup tasks or their own orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // In staff dashboard, do not show orders claimed/in-transit by other drivers
      if (!isManager && isAssignedToOtherStaff(o)) {
        return false;
      }

      // Status filter
      if (statusFilter === "active") {
        if (o.status !== "preparing" && o.status !== "ready" && o.status !== "out_for_delivery") return false;
      } else if (statusFilter !== "all" && o.status !== statusFilter) {
        return false;
      }

      // Search query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const matchName = o.address?.fullName?.toLowerCase().includes(q);
      const matchPhone = o.address?.phone?.includes(q);
      const matchRecipientName = o.address?.recipientName?.toLowerCase().includes(q);
      const matchRecipientPhone = o.address?.recipientPhone?.includes(q);
      const matchOrderId = o.orderId?.toLowerCase().includes(q);
      const matchCity = o.address?.city?.toLowerCase().includes(q);
      const matchStreet = o.address?.street?.toLowerCase().includes(q);
      return (
        matchName ||
        matchPhone ||
        matchRecipientName ||
        matchRecipientPhone ||
        matchOrderId ||
        matchCity ||
        matchStreet
      );
    });
  }, [orders, statusFilter, searchQuery, isManager, isAssignedToOtherStaff]);

  // Operational metrics: scoped to this particular staff member when !isManager
  const metrics = useMemo(() => {
    const ready = orders.filter(
      (o) => (o.status === "preparing" || o.status === "ready") && (isManager || !isAssignedToOtherStaff(o))
    ).length;
    const inTransit = orders.filter(
      (o) => o.status === "out_for_delivery" && (isManager || isMyOrder(o))
    ).length;
    const deliveredToday = orders.filter(
      (o) => o.status === "delivered" && (isManager || isMyOrder(o))
    ).length;
    const codToCollect = orders
      .filter(
        (o) =>
          o.status === "out_for_delivery" &&
          isOrderCod(o) &&
          !isCashCollected(o) &&
          (isManager || isMyOrder(o))
      )
      .reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);

    return { ready, inTransit, deliveredToday, codToCollect };
  }, [orders, isManager, isAssignedToOtherStaff, isMyOrder]);

  // Comprehensive COD cash summary & reconciliation dataset: scoped to this particular staff member
  const codSummary = useMemo(() => {
    const allCodOrders = orders.filter(
      (o) => isOrderCod(o) || Boolean(o.codPaymentHandler?.collected)
    );

    // When viewing as staff (not manager), restrict COD dataset strictly to orders collected by this staff member
    const codOrders = isManager ? allCodOrders : allCodOrders.filter(isMyOrder);

    const collectedOrders = codOrders.filter((o) => o.status === "delivered" && (o.codPaymentHandler?.collected || o.paymentStatus === "paid"));
    const totalCollected = collectedOrders.reduce(
      (sum, o) => sum + (o.codPaymentHandler?.amount || o.totalAmount || 0),
      0
    );

    const unsettledOrders = collectedOrders.filter((o) => !o.codPaymentHandler?.settledWithManager);
    const totalUnsettled = unsettledOrders.reduce(
      (sum, o) => sum + (o.codPaymentHandler?.amount || o.totalAmount || 0),
      0
    );

    const settledOrders = collectedOrders.filter((o) => o.codPaymentHandler?.settledWithManager);
    const totalSettled = settledOrders.reduce(
      (sum, o) => sum + (o.codPaymentHandler?.amount || o.totalAmount || 0),
      0
    );

    // Group by staff
    const staffMap = {};
    collectedOrders.forEach((o) => {
      const staffName = o.codPaymentHandler?.name || "General Delivery Staff";
      const staffId = o.codPaymentHandler?.id || "unknown";
      const key = `${staffName}_${staffId}`;
      if (!staffMap[key]) {
        staffMap[key] = {
          staffId,
          staffName,
          staffPhone: o.codPaymentHandler?.phone || "",
          orderIds: [],
          totalCollected: 0,
          unsettledAmount: 0,
          settledAmount: 0,
        };
      }
      const amt = o.codPaymentHandler?.amount || o.totalAmount || 0;
      staffMap[key].orderIds.push(o._id);
      staffMap[key].totalCollected += amt;
      if (o.codPaymentHandler?.settledWithManager) {
        staffMap[key].settledAmount += amt;
      } else {
        staffMap[key].unsettledAmount += amt;
      }
    });

    let staffList = Object.values(staffMap);
    if (!isManager) {
      // In staff dashboard, only show this particular staff member's record
      staffList = staffList.filter(
        (s) =>
          (currentStaffId && String(s.staffId) === String(currentStaffId)) ||
          (currentStaffPhone && s.staffPhone === currentStaffPhone) ||
          (currentStaffName && s.staffName.toLowerCase().trim() === currentStaffName.toLowerCase().trim())
      );
    }

    return {
      codOrders,
      collectedOrders,
      unsettledOrders,
      settledOrders,
      totalCollected,
      totalUnsettled,
      totalSettled,
      staffList,
    };
  }, [orders, isManager, isMyOrder, currentStaffId, currentStaffPhone, currentStaffName]);

  // Export COD Cash Audit Ledger to CSV
  function downloadCodReport() {
    const exportTarget = codSummary.collectedOrders;
    if (!exportTarget || exportTarget.length === 0) {
      toast.error("No collected COD orders to export.");
      return;
    }

    const headers = [
      "Order ID",
      "Customer Name",
      "Customer Phone",
      "Delivery Address",
      "Amount Collected (INR)",
      "Collected By Staff",
      "Staff Phone",
      "Collection Date & Time",
      "Settled With Manager",
      "Settlement Time",
    ];

    const rows = exportTarget.map((o) => {
      const handler = o.codPaymentHandler || {};
      const uniqueId = o.orderId || o._id;
      const customer = o.address?.fullName || "Customer";
      const phone = o.address?.phone || "";
      const address = `${o.address?.street || ""}, ${o.address?.city || ""}`.replace(/"/g, '""');
      const amount = handler.amount || o.totalAmount || 0;
      const staffName = handler.name || "Delivery Staff";
      const staffPhone = handler.phone || "";
      const collectedAt = handler.collectedAt ? new Date(handler.collectedAt).toLocaleString() : "";
      const isSettled = handler.settledWithManager ? "Yes" : "No";
      const settledAt = handler.settledAt ? new Date(handler.settledAt).toLocaleString() : "";

      return [
        `"${uniqueId}"`,
        `"${customer.replace(/"/g, '""')}"`,
        `"${phone}"`,
        `"${address}"`,
        amount,
        `"${staffName.replace(/"/g, '""')}"`,
        `"${staffPhone}"`,
        `"${collectedAt}"`,
        `"${isSettled}"`,
        `"${settledAt}"`,
      ];
    });

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `pet_protocols_cod_cash_ledger_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("COD Cash Audit Ledger downloaded.");
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ── 4 COMPACT OPERATIONAL METRIC CARDS ─────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1: Ready at Kitchen */}
        <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-3 sm:p-5 shadow-xs flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider block truncate">
              READY AT KITCHEN
            </span>
            <div className="text-xl sm:text-2xl lg:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono mt-0.5 sm:mt-1 truncate">
              {metrics.ready}
            </div>
            <span className="text-[10px] sm:text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 block truncate">
              Orders ready
            </span>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
            <ChefHat className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        {/* Metric 2: Out in Transit */}
        <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-3 sm:p-5 shadow-xs flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-blue-600 dark:text-blue-400 uppercase tracking-wider block truncate">
              OUT FOR DELIVERY
            </span>
            <div className="text-xl sm:text-2xl lg:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-0.5 sm:mt-1 truncate">
              {metrics.inTransit}
            </div>
            <span className="text-[10px] sm:text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 block truncate">
              Orders in transit
            </span>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20">
            <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        {/* Metric 3: Delivered Today */}
        <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-3 sm:p-5 shadow-xs flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block truncate">
              DELIVERED TODAY
            </span>
            <div className="text-xl sm:text-2xl lg:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 sm:mt-1 truncate">
              {metrics.deliveredToday}
            </div>
            <span className="text-[10px] sm:text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 block truncate">
              Orders completed
            </span>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        {/* Metric 4: COD Due to Collect */}
        <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-3 sm:p-5 shadow-xs flex items-center justify-between min-w-0">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-stone-600 dark:text-stone-300 uppercase tracking-wider block truncate">
              COD DUE TO COLLECT
            </span>
            <div className="text-xl sm:text-2xl lg:text-3xl font-black text-stone-900 dark:text-white font-mono mt-0.5 sm:mt-1 truncate">
              ₹{metrics.codToCollect.toFixed(2)}
            </div>
            <span className="text-[10px] sm:text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 block truncate">
              From pending orders
            </span>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <Banknote className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
      </div>

      {/* ── SEARCH & FILTERS TOOLBAR ─────────────────────────────────── */}
      <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full md:w-96">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Search by customer, phone, order ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-xs sm:text-sm text-stone-800 dark:text-stone-200 placeholder-stone-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 min-h-[40px]"
          />
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto no-scrollbar scroll-smooth pb-0.5 md:pb-0">
          {[
            { id: "active", label: `Active (${metrics.ready + metrics.inTransit})` },
            { id: "preparing", label: "Ready at Kitchen" },
            { id: "out_for_delivery", label: "Out for Delivery" },
            { id: "delivered", label: "Delivered" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setStatusFilter(tab.id);
                setActiveTab("deliveries");
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 min-h-[36px] ${
                activeTab === "deliveries" && statusFilter === tab.id
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-white dark:bg-white/5 border border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-white/10"
              }`}
            >
              {tab.label}
            </button>
          ))}

          {/* COD Cash Register Toggle Pill */}
          <button
            onClick={() => setActiveTab(activeTab === "deliveries" ? "cod_register" : "deliveries")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 min-h-[36px] flex items-center gap-1.5 border ${
              activeTab === "cod_register"
                ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                : "bg-white dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-white/10"
            }`}
            title="Toggle COD Cash Register & Reconciliation"
          >
            <Wallet size={13} />
            <span>COD Register</span>
          </button>
        </div>
      </div>

      {activeTab === "deliveries" && (
        <>

      {/* ── LIVE DELIVERY GPS STATUS PANEL ───────────────────────────── */}
      {gpsTransmitter.trackingStatus === "permission_denied" && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-rose-900 dark:text-rose-200">
                  Location Permission Denied
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-500/20 text-rose-700 dark:text-rose-300">
                  GPS Blocked
                </span>
              </div>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 max-w-2xl leading-relaxed">
                Device location access is required to transmit live coordinates to customers during transit. Please tap the lock / settings icon in your browser address bar, enable Location permissions, and retry.
              </p>
            </div>
          </div>
          <button
            onClick={() => gpsTransmitter.stopTracking("idle")}
            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition shrink-0 cursor-pointer min-h-[38px]"
          >
            Dismiss Alert
          </button>
        </div>
      )}

      {gpsTransmitter.trackingStatus === "unsupported" && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center gap-3">
          <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0" />
          <div className="text-xs text-amber-800 dark:text-amber-200">
            <strong className="block font-bold">Geolocation Unsupported</strong>
            This device browser does not provide standard GPS geolocation APIs.
          </div>
        </div>
      )}


      {/* ── ORDERS LIST ─────────────────────────────────────────────── */}
      {!loading && error && orders.length > 0 && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{error} Showing last loaded orders.</span>
          </div>
          <button
            type="button"
            onClick={() => loadOrders(true)}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-stone-500 dark:text-stone-400">
          <RefreshCw size={28} className="animate-spin mx-auto text-blue-500 mb-3" />
          <p className="text-sm font-medium">Loading live delivery tasks...</p>
        </div>
      ) : error && orders.length === 0 ? (
        <div className="bg-white dark:bg-[#10141f] border border-rose-200/90 dark:border-rose-500/30 rounded-3xl p-12 text-center">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-900 dark:text-white">
            Unable to load delivery orders
          </h3>
          <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 max-w-sm mx-auto">
            {error}
          </p>
          <button
            type="button"
            onClick={() => loadOrders(false)}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition cursor-pointer shadow-xs"
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-3xl p-12 text-center">
          <Package className="w-12 h-12 text-stone-300 dark:text-stone-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-900 dark:text-white">
            No delivery orders found
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-sm mx-auto">
            {searchQuery
              ? `No deliveries matching "${searchQuery}".`
              : "All delivery dispatches for this filter have been completed."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isExpanded = expandedOrderId === order._id;
            const isCOD = isOrderCod(order);
            const isPaid = isCashCollected(order);
            const isUpdating = updatingId === order._id;
            const isPickup = isPickupOrder(order);
            const isOrderTracking =
              gpsTransmitter.activeOrderId === order._id ||
              gpsTransmitter.activeOrderId === order.orderId;

            return (
              <div
                key={order._id}
                className="bg-white dark:bg-[#10141f] border border-stone-200/90 dark:border-white/10 rounded-2xl shadow-xs transition-all hover:border-blue-500/40"
              >
                {/* ── CARD HEADER ───────────────────────────────────── */}
                <div className="p-4 sm:p-5 rounded-t-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 border-b border-stone-100 dark:border-white/5">
                  <div className="flex items-start gap-3.5 w-full min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[#edf5ff] dark:bg-blue-950/40 text-[#2563eb] dark:text-blue-400 flex items-center justify-center shrink-0 border border-[#dbeafe] dark:border-blue-500/20">
                      <Truck size={20} />
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* Top line: Order ID, and on mobile status badge */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <span className="font-extrabold text-sm sm:text-base text-stone-900 dark:text-white font-mono tracking-tight">
                            #{order.orderId || order._id.slice(-6).toUpperCase()}
                          </span>
                          <span className="text-xs text-stone-300 dark:text-stone-700 hidden sm:inline">•</span>
                          <span className="text-xs text-stone-500 dark:text-stone-400 hidden sm:inline">
                            {order.items?.length || 1} {order.items?.length === 1 ? "item" : "items"}
                          </span>
                          <span className="text-xs text-stone-300 dark:text-stone-700 hidden sm:inline">•</span>
                          <span className="text-xs font-bold text-stone-900 dark:text-white hidden sm:inline">
                            Total: ₹{(order.totalAmount || 0).toFixed(2)}
                          </span>
                          <span className="text-xs text-stone-500 dark:text-stone-400 hidden sm:inline-flex items-center gap-1">
                            <Clock size={11} />
                            {new Date(order.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>

                        {/* Status Badge (Desktop position - omitted for out_for_delivery per request) */}
                        {order.status !== "out_for_delivery" && (
                          <div className="hidden md:block">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 inline-flex items-center gap-1.5 ${
                                order.status === "preparing"
                                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                  : order.status === "delivered"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                  : "bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-500/30"
                              }`}
                            >
                              <Bike size={13} className="text-stone-600 dark:text-stone-300" />
                              <span>
                                {order.status === "preparing"
                                  ? "PREPARING"
                                  : order.status === "delivered"
                                  ? "DELIVERED"
                                  : order.status?.toUpperCase()}
                              </span>
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Mobile status badge (omitted for out_for_delivery per request) */}
                      {order.status !== "out_for_delivery" && (
                        <div className="md:hidden mt-1">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1.5 ${
                              order.status === "preparing"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                : order.status === "delivered"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                : "bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-500/30"
                            }`}
                          >
                            <Bike size={11} />
                            <span>
                              {order.status === "preparing"
                                ? "PREPARING"
                                : order.status === "delivered"
                                ? "DELIVERED"
                                : order.status?.toUpperCase()}
                            </span>
                          </span>
                        </div>
                      )}

                      {/* Badges Row: GPS & Payment/COD */}
                      <div className="flex items-center gap-2 flex-wrap mt-2 sm:mt-2.5">
                        {order.status === "out_for_delivery" && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${
                              isOrderTracking
                                ? "bg-[#ecfdf5] dark:bg-emerald-950/30 text-[#16a34a] dark:text-emerald-400 border-[#d1fae5] dark:border-emerald-500/30"
                                : "bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-white/10"
                            }`}
                          >
                            <Radio size={12} className={isOrderTracking ? "animate-pulse" : ""} />
                            <span className="hidden sm:inline">{isOrderTracking ? "Live GPS Active" : "GPS Inactive"}</span>
                            <span className="sm:hidden">{isOrderTracking ? "Live GPS" : "GPS Inactive"}</span>
                          </span>
                        )}

                        {isCOD ? (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${
                              isPaid
                                ? "bg-[#ecfdf5] dark:bg-emerald-950/30 text-[#16a34a] dark:text-emerald-400 border-[#d1fae5] dark:border-emerald-500/30"
                                : "bg-[#fff7ed] dark:bg-orange-950/30 text-[#ea580c] dark:text-orange-400 border-[#ffedd5] dark:border-orange-500/30"
                            }`}
                          >
                            <AlertTriangle size={12} className={isPaid ? "text-[#16a34a]" : "text-[#ea580c]"} />
                            <span>{isPaid ? "COD: Paid" : `COD: ₹${Math.round(order.totalAmount || 0)}`}</span>
                          </span>
                        ) : isPaid ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-[#ecfdf5] dark:bg-emerald-950/30 text-[#16a34a] dark:text-emerald-400 border-[#d1fae5] dark:border-emerald-500/30 flex items-center gap-1.5">
                            <Check size={12} strokeWidth={2.5} />
                            <span>Paid Online</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-[#fff7ed] dark:bg-orange-950/30 text-[#ea580c] dark:text-orange-400 border-[#ffedd5] dark:border-orange-500/30 flex items-center gap-1.5">
                            <AlertTriangle size={12} className="text-[#ea580c]" />
                            <span>Payment Pending</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Header Actions */}
                  <div className="w-full md:w-auto flex flex-col md:flex-col items-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-stone-100 dark:border-white/5">
                    {(order.status === "preparing" || order.status === "ready") && (
                      isManager ? (
                        order.assignedDeliveryStaff?.id ? (
                          <button
                            onClick={() => updateOrderStatus(order._id, "out_for_delivery")}
                            disabled={isUpdating}
                            className="w-full sm:w-auto min-h-[40px] bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Truck size={14} />
                            <span>Dispatch Order</span>
                          </button>
                        ) : (
                          <Link
                            href="/delivery/assign"
                            className="w-full sm:w-auto min-h-[40px] bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5"
                          >
                            <Bike size={14} />
                            <span>Assign Driver</span>
                          </Link>
                        )
                      ) : (
                        <button
                          onClick={() => updateOrderStatus(order._id, "out_for_delivery", { selfPickup: true })}
                          disabled={isUpdating}
                          className="w-full sm:w-auto min-h-[40px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Bike size={14} />
                          <span>Pick Up Parcel</span>
                        </button>
                      )
                    )}

                    {order.status === "out_for_delivery" && (
                      <div className={`w-full md:w-auto grid ${isPickup ? "grid-cols-2" : "grid-cols-3"} sm:flex sm:items-center gap-2`}>
                        {!isPickup && (
                          isOrderTracking ? (
                            <button
                              onClick={() => stopGpsForOrder(order)}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#fecaca] dark:border-rose-500/30 bg-[#fef2f2] dark:bg-rose-950/30 hover:bg-[#fee2e2] text-[#dc2626] dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                              title="Stop sending GPS coordinates for this order"
                            >
                              <Power size={13} className="text-[#dc2626] dark:text-rose-400 shrink-0" />
                              <span className="truncate">Stop GPS</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => startGpsForOrder(order.orderId || order._id, order)}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dbeafe] dark:border-blue-500/30 bg-[#eff6ff] dark:bg-blue-950/30 hover:bg-[#dbeafe] text-[#2563eb] dark:text-blue-400 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                              title="Transmit live device GPS"
                            >
                              <Navigation size={13} className="text-[#2563eb] dark:text-blue-400 shrink-0" />
                              <span className="truncate">Share GPS</span>
                            </button>
                          )
                        )}

                        <button
                          onClick={() => {
                            setHandoverModalOrder(order);
                            setHandoverOtpCode("");
                            setHandoverError("");
                            setHandoverRemainingAttempts(null);
                          }}
                          disabled={isUpdating}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#009966] hover:bg-[#008055] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-50 shadow-xs"
                        >
                          <KeyRound size={14} className="shrink-0" />
                          <span className="truncate">Verify OTP</span>
                        </button>

                        {/* More Menu Dropdown */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setMoreMenuOrderId(moreMenuOrderId === order._id ? null : order._id)}
                            className="w-full sm:w-auto min-h-[40px] px-3 py-2 rounded-xl bg-stone-50 hover:bg-stone-100 dark:bg-white/5 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition inline-flex items-center justify-center gap-1 cursor-pointer font-bold text-xs border border-stone-200/80 dark:border-white/10"
                            title="More Secondary Actions"
                            aria-label="More secondary actions"
                          >
                            <span className="hidden sm:inline">More</span>
                            <MoreVertical size={14} />
                          </button>

                          {moreMenuOrderId === order._id && (
                            <>
                              <div
                                className="fixed inset-0 z-30"
                                onClick={() => setMoreMenuOrderId(null)}
                              />
                              <div className="absolute right-0 top-full mt-1.5 w-56 bg-white dark:bg-[#151926] rounded-2xl border border-stone-200/90 dark:border-white/10 shadow-xl z-40 py-1.5 divide-y divide-stone-100 dark:divide-white/5 text-xs">
                                <div className="p-1 space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedOrderId(isExpanded ? null : order._id);
                                      setMoreMenuOrderId(null);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/5 font-semibold text-left transition"
                                  >
                                    <Package size={14} className="text-orange-500 shrink-0" />
                                    <span>{isExpanded ? "Hide Full Details" : "View Full Details"}</span>
                                  </button>

                                  {order.address && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const addrStr = [order.address.street, order.address.city, order.address.pincode].filter(Boolean).join(", ");
                                        if (navigator.clipboard) {
                                          navigator.clipboard.writeText(addrStr);
                                          toast.success("Delivery address copied!");
                                        }
                                        setMoreMenuOrderId(null);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/5 font-semibold text-left transition"
                                    >
                                      <Copy size={14} className="text-blue-500 shrink-0" />
                                      <span>Copy Delivery Address</span>
                                    </button>
                                  )}

                                  {(order.address?.recipientPhone || order.address?.phone) && (
                                    <a
                                      href={`tel:${order.address?.recipientPhone || order.address?.phone}`}
                                      onClick={() => setMoreMenuOrderId(null)}
                                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/5 font-semibold text-left transition"
                                    >
                                      <Phone size={14} className="text-emerald-500 shrink-0" />
                                      <span>Call Customer</span>
                                    </a>
                                  )}
                                </div>

                                <div className="p-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      loadOrders(true);
                                      setMoreMenuOrderId(null);
                                      toast.success("Order status refreshed");
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5 font-medium text-left transition"
                                  >
                                    <RefreshCw size={13} className="shrink-0" />
                                    <span>Refresh Status</span>
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* ── MAP-FIRST DISPATCH WORKSPACE (Laptop: 60% Map / 40% Side Panel, Mobile: Stacked Map First) ── */}
                {(() => {
                  const hasCustomerLiveGps = Boolean(order.customerLocation?.latitude && order.customerLocation?.longitude);
                  const navLat = order.address?.latitude || order.customerLocation?.latitude;
                  const navLng = order.address?.longitude || order.customerLocation?.longitude;
                  const isMapOpen = expandedMapOrderIds.has(order._id);
                  const distInfo = getOrderDistanceInfo(order);
                  const isCOD = isOrderCod(order);
                  const isPaid = isCashCollected(order);

                  // Determine staff / rider live origin coordinates
                  const effectiveStaffLat =
                    gpsTransmitter.lastLocation?.latitude ??
                    staffDeviceCoords?.latitude ??
                    order.deliveryTracking?.currentLocation?.latitude ??
                    distInfo?.restCoords?.lat;

                  const effectiveStaffLng =
                    gpsTransmitter.lastLocation?.longitude ??
                    staffDeviceCoords?.longitude ??
                    order.deliveryTracking?.currentLocation?.longitude ??
                    distInfo?.restCoords?.lng;

                  const hasLiveStaff = Boolean(
                    gpsTransmitter.lastLocation?.latitude ||
                    staffDeviceCoords?.latitude ||
                    order.deliveryTracking?.currentLocation?.latitude
                  );

                  const staffLabel = hasLiveStaff
                    ? (currentStaffName || "Staff Location")
                    : (restaurantName || "Restaurant Kitchen");

                  const customerLabel =
                    order.recipientName ||
                    order.address?.recipientName ||
                    order.address?.fullName ||
                    order.user?.name ||
                    "Customer Destination";

                  const mapplsUrl = (navLat && navLng) ? buildMapplsDirectionUrl({
                    startLat: effectiveStaffLat,
                    startLng: effectiveStaffLng,
                    startLabel: staffLabel,
                    destLat: navLat,
                    destLng: navLng,
                    destLabel: customerLabel,
                    mode: "driving",
                  }) : null;

                  const handleStartMappls = (e) => {
                    if (mapplsUrl && effectiveStaffLat && effectiveStaffLng) return;
                    if (typeof window !== "undefined" && navigator.geolocation) {
                      e.preventDefault();
                      const newTab = window.open("about:blank", "_blank");
                      navigator.geolocation.getCurrentPosition(
                        (pos) => {
                          const sLat = pos.coords.latitude;
                          const sLng = pos.coords.longitude;
                          setStaffDeviceCoords({
                            latitude: sLat,
                            longitude: sLng,
                            accuracy: pos.coords.accuracy,
                          });
                          const freshUrl = buildMapplsDirectionUrl({
                            startLat: sLat,
                            startLng: sLng,
                            startLabel: currentStaffName || "Staff Location",
                            destLat: navLat,
                            destLng: navLng,
                            destLabel: customerLabel,
                            mode: "driving",
                          });
                          if (newTab) {
                            newTab.location.href = freshUrl || mapplsUrl;
                          }
                        },
                        () => {
                          if (newTab) {
                            newTab.location.href = mapplsUrl;
                          }
                        },
                        { enableHighAccuracy: true, timeout: 4000, maximumAge: 10000 }
                      );
                    }
                  };

                  return (
                    <div className="p-4 sm:p-5 bg-[#fafafa] dark:bg-black/20 grid grid-cols-1 lg:grid-cols-12 gap-4">
                      {/* ── PRIMARY WORKSPACE: Live Map (approx 60-65% width on laptop) ── */}
                      <div className="lg:col-span-7 xl:col-span-8 bg-white dark:bg-[#151926] p-4 sm:p-5 rounded-2xl border border-stone-200/80 dark:border-white/5 space-y-3 flex flex-col justify-between shadow-2xs">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-stone-900 dark:text-white">
                              <Compass size={15} className="text-blue-600 dark:text-blue-400" />
                              <span>Live Doorstep Route Map</span>
                            </div>
                            {(navLat && navLng) && (
                              <div className="flex items-center gap-1.5">
                                {isMapOpen && (
                                  <button
                                    type="button"
                                    onClick={() => setEnlargedOrderMapId(enlargedOrderMapId === order._id ? null : order._id)}
                                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5 transition cursor-pointer"
                                    title={enlargedOrderMapId === order._id ? "Exit Enlarged Map" : "Enlarge Map View"}
                                  >
                                    {enlargedOrderMapId === order._id ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => toggleDoorstepMap(order._id)}
                                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5 transition cursor-pointer"
                                  title={isMapOpen ? "Collapse Map" : "Expand Map"}
                                >
                                  <ChevronUp size={16} className={`transition-transform duration-200 ${isMapOpen ? "" : "rotate-180"}`} />
                                </button>
                              </div>
                            )}
                          </div>

                          {(navLat && navLng) ? (
                            isMapOpen ? (
                              <div className={`w-full ${enlargedOrderMapId === order._id ? "" : "h-[340px] sm:h-[380px] lg:h-[430px] rounded-2xl overflow-hidden border border-stone-200 dark:border-white/10 relative"}`}>
                                <DeliveryRouteMap
                                  key={`delivery-map-${order._id}`}
                                  origin={
                                    !isManager && gpsTransmitter.lastLocation?.latitude
                                      ? {
                                          lat: gpsTransmitter.lastLocation.latitude,
                                          lng: gpsTransmitter.lastLocation.longitude,
                                          heading: gpsTransmitter.lastLocation.heading,
                                        }
                                      : !isManager && staffDeviceCoords?.latitude
                                      ? {
                                          lat: staffDeviceCoords.latitude,
                                          lng: staffDeviceCoords.longitude,
                                          heading: 0,
                                        }
                                      : order.deliveryTracking?.currentLocation?.latitude
                                      ? {
                                          lat: order.deliveryTracking.currentLocation.latitude,
                                          lng: order.deliveryTracking.currentLocation.longitude,
                                          heading: order.deliveryTracking.currentLocation.heading,
                                        }
                                      : null
                                  }
                                  isManagerView={isManager}
                                  restaurant={order.restaurant}
                                  deliveryTracking={order.deliveryTracking}
                                  destination={{
                                    lat: navLat,
                                    lng: navLng,
                                    latitude: navLat,
                                    longitude: navLng,
                                    street: order.address?.street,
                                    city: order.address?.city,
                                    pincode: order.address?.pincode,
                                    phone: order.address?.phone,
                                    recipientPhone: order.address?.recipientPhone,
                                  }}
                                  customerLocation={order.customerLocation}
                                  orderId={order.orderId || order._id}
                                  initialStatus={order.status}
                                  recipientName={order.address?.recipientName || order.address?.fullName}
                                  compact={enlargedOrderMapId !== order._id}
                                  isEnlarged={enlargedOrderMapId === order._id}
                                  onToggleEnlarge={(val) => setEnlargedOrderMapId(val ? order._id : null)}
                                />
                              </div>
                            ) : (
                              <div
                                onClick={() => toggleDoorstepMap(order._id)}
                                className="h-[220px] rounded-2xl border border-dashed border-stone-200 dark:border-white/10 bg-stone-50/50 dark:bg-white/[0.01] hover:bg-stone-100/50 dark:hover:bg-white/[0.03] transition cursor-pointer flex flex-col items-center justify-center p-4 text-center group"
                              >
                                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                                  <Compass size={20} />
                                </div>
                                <span className="font-extrabold text-xs text-stone-800 dark:text-stone-200">
                                  Interactive Route Map Hidden
                                </span>
                                <span className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 max-w-[200px]">
                                  Click to show live map and GPS navigation
                                </span>
                                <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                                  <span>Show Route Map</span>
                                  <ExternalLink size={10} />
                                </span>
                              </div>
                            )
                          ) : (
                            <div className="h-[220px] rounded-2xl border border-stone-200/80 dark:border-white/5 bg-stone-50/40 dark:bg-white/[0.02] flex flex-col items-center justify-center p-4 text-center">
                              <MapPin size={24} className="text-stone-300 dark:text-stone-600 mb-1" />
                              <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                                No coordinates pinned for this order
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Map Legend Footer */}
                        <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 pt-2.5 border-t border-stone-100 dark:border-white/5">
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1.5 font-medium">
                              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                              <span>Rider</span>
                            </span>
                            <span className="flex items-center gap-1.5 font-medium">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                              <span>Doorstep</span>
                            </span>
                          </div>
                          <span className="text-[11px] text-stone-400 dark:text-stone-500 font-medium truncate max-w-[150px]">
                            {order.address?.street ? `via ${order.address.street}` : "via Doorstep"}
                          </span>
                        </div>
                      </div>

                      {/* ── SECONDARY WORKSPACE: Compact Order & Delivery Panel (approx 35-40% width on laptop) ── */}
                      <div className="lg:col-span-5 xl:col-span-4 space-y-4 flex flex-col justify-between">
                        {/* Customer Details Box */}
                        <div className="bg-white dark:bg-[#151926] p-4 sm:p-5 rounded-2xl border border-stone-200/80 dark:border-white/5 space-y-3 shadow-2xs">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-stone-900 dark:text-white">
                              <MapPin size={15} className="text-blue-600 dark:text-blue-400" />
                              <span>Destination</span>
                            </div>
                            {(order.address?.isDifferentRecipient || order.address?.recipientPhone) && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20">
                                🎁 Alternate
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div className="font-bold text-xs sm:text-sm text-stone-900 dark:text-white">
                              {order.address?.recipientName || order.address?.fullName || order.user?.name || "Customer"}
                            </div>
                            {(order.address?.recipientPhone || order.address?.phone) && (
                              <a
                                href={`tel:${order.address?.recipientPhone || order.address?.phone}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ecfdf5] dark:bg-emerald-950/30 text-[#16a34a] dark:text-emerald-400 border border-[#d1fae5] dark:border-emerald-500/30 font-bold text-xs hover:bg-[#dcfce7] transition active:scale-95 shrink-0"
                              >
                                <Phone size={12} className="shrink-0" />
                                <span>Call</span>
                              </a>
                            )}
                          </div>

                          <div className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                            <p>
                              {order.address?.street}, {order.address?.city}
                              {order.address?.state ? `, ${order.address?.state}` : ""}
                              {order.address?.pincode ? ` ${order.address?.pincode}` : ""}
                            </p>
                          </div>

                          {/* GPS / Distance Chips */}
                          {(navLat && navLng) ? (
                            <div className="flex items-center gap-2 flex-wrap text-xs pt-0.5">
                              {hasCustomerLiveGps ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ecfdf5] dark:bg-emerald-950/30 text-[#16a34a] dark:text-emerald-400 border border-[#d1fae5] dark:border-emerald-500/30">
                                  <Compass size={11} className="shrink-0" />
                                  <span>Live GPS (±{Math.round(order.customerLocation.accuracy || 10)}m)</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                                  <MapPin size={11} className="shrink-0" />
                                  <span>Pinned GPS</span>
                                </span>
                              )}

                              {distInfo?.distanceKm ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#fef2f2] dark:bg-rose-950/30 text-[#ef4444] dark:text-rose-400 border border-[#fecaca] dark:border-rose-500/30">
                                  <span>{distInfo.distanceKm} km away</span>
                                </span>
                              ) : null}
                            </div>
                          ) : null}

                          {(navLat && navLng) && (
                            <div className="pt-2 border-t border-stone-100 dark:border-white/5">
                              <a
                                href={mapplsUrl}
                                onClick={handleStartMappls}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-bold text-xs shadow-xs transition cursor-pointer bg-[#1e60ff] hover:bg-blue-700 text-white active:scale-98"
                              >
                                <Navigation size={13} className="fill-white" />
                                <span>Navigate (Mappls)</span>
                              </a>
                            </div>
                          )}
                        </div>

                        {/* Payment & OTP-Gated COD Box */}
                        <div className="bg-white dark:bg-[#151926] p-4 sm:p-5 rounded-2xl border border-stone-200/80 dark:border-white/5 space-y-3 shadow-2xs flex-1 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-stone-900 dark:text-white">
                                <Banknote size={15} className="text-emerald-500" />
                                <span>Payment & COD</span>
                              </div>
                              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                                {isCOD ? "Cash on Delivery" : "Online"}
                              </span>
                            </div>

                            <div className="flex items-center justify-between py-1">
                              <span className="text-xs text-stone-400 block font-medium">
                                {isPaid ? "Total Paid" : "Amount to Collect"}
                              </span>
                              <span className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
                                ₹{(order.totalAmount || 0).toFixed(2)}
                              </span>
                            </div>

                            {/* Status notice */}
                            {!isPaid && (
                              <div className="text-xs font-semibold text-[#ea580c] dark:text-orange-400 flex items-center gap-1.5 py-0.5">
                                <AlertTriangle size={13} className="shrink-0" />
                                <span>{isCOD ? "Cash collection pending" : "Online payment pending"}</span>
                              </div>
                            )}

                            {isPaid && (
                              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 py-0.5">
                                <BadgeCheck size={13} className="shrink-0" />
                                <span>{isCOD ? "Cash Collected at Doorstep" : "Paid Online (No Cash Required)"}</span>
                              </div>
                            )}
                          </div>

                          {/* Cash Collection Action - GATED BY OTP */}
                          <div className="pt-2 border-t border-stone-100 dark:border-white/5">
                            {isCOD && !isPaid && (
                              order.status === "delivered" ? (
                                <button
                                  type="button"
                                  onClick={() => handleCollectCash(order)}
                                  disabled={updatingId !== null}
                                  className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#ff5e00] hover:bg-[#e05200] text-white font-bold text-xs sm:text-sm transition shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                                >
                                  <Banknote size={15} />
                                  <span>Record Cash Collection</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    toast.error("Verify customer handover OTP first to enable cash collection.");
                                    setHandoverModalOrder(order);
                                    setHandoverOtpCode("");
                                    setHandoverError("");
                                    setHandoverRemainingAttempts(null);
                                  }}
                                  className="w-full min-h-[42px] px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/5 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 border border-stone-200/80 dark:border-white/10 font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                                  title="First verify OTP from customer to enable cash collecting"
                                >
                                  <Lock size={14} className="text-amber-500 shrink-0" />
                                  <span>Verify OTP to Unlock Cash Collection</span>
                                </button>
                              )
                            )}

                            {/* Settlement status */}
                            {isPaid && isOrderCod(order) && order.status === "delivered" && order.codPaymentHandler?.collected && (
                              <div className="flex items-center justify-between text-xs pt-1">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  order.codPaymentHandler?.settledWithManager
                                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                    : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                }`}>
                                  {order.codPaymentHandler?.settledWithManager
                                    ? "✓ Settled with Manager"
                                    : "In Driver's Hand"}
                                </span>
                                {isManager && !order.codPaymentHandler?.settledWithManager && (
                                  <button
                                    onClick={() => handleSettleCash(order._id)}
                                    disabled={updatingId !== null}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                                  >
                                    Settle
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* ── FULL-WIDTH EXPAND/COLLAPSE ACCORDION BUTTON ── */}
                <button
                  type="button"
                  onClick={() => setExpandedOrderId(isExpanded ? null : order._id)}
                  className={`w-full py-3 px-4 border-t border-stone-100 dark:border-white/5 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition bg-stone-50/40 dark:bg-white/[0.01] hover:bg-stone-100/60 cursor-pointer ${isExpanded ? "" : "rounded-b-2xl"}`}
                >
                  <Package size={14} className="text-stone-400" />
                  <span>{isExpanded ? "Hide Full Order Details" : "View Full Order Details"}</span>
                  <ChevronDown size={14} className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                </button>

                {/* ── EXPANDED FULL DETAILS (Order items & Instructions) ─── */}
                {isExpanded && (
                  <div className="p-4 sm:p-5 rounded-b-2xl border-t border-stone-200/80 dark:border-white/10 bg-white dark:bg-[#10141f] space-y-4">
                    <h4 className="font-extrabold text-xs text-stone-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Package size={14} className="text-orange-500" />
                      <span>Order Items Breakdown & Special Instructions</span>
                    </h4>

                    {/* Items table */}
                    <div className="divide-y divide-stone-100 dark:divide-white/5 border border-stone-200/80 dark:border-white/5 rounded-xl overflow-hidden">
                      {order.items?.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-stone-50/50 dark:bg-white/[0.02] flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-md bg-stone-200 dark:bg-white/10 font-black flex items-center justify-center text-xs">
                              {item.quantity}x
                            </span>
                            <div>
                              <span className="font-bold text-stone-900 dark:text-white">
                                {item.name}
                              </span>
                              {item.foodType && (
                                <span
                                  className={`ml-2 text-[10px] font-bold uppercase px-1.5 py-0.2 rounded ${
                                    item.foodType === "veg"
                                      ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                                      : "bg-red-500/10 text-red-600 border border-red-500/20"
                                  }`}
                                >
                                  {item.foodType}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="font-bold text-stone-800 dark:text-stone-200">
                            ₹{((item.price || 0) * (item.quantity || 1)).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Customer Notes */}
                    {order.notes && (
                      <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                        <span className="font-bold block">Delivery / Food Instructions:</span>
                        <p className="mt-0.5">{order.notes}</p>
                      </div>
                    )}

                    {/* Financial Breakdown */}
                    <div className="bg-stone-50 dark:bg-white/5 p-3 rounded-xl space-y-1 text-xs text-stone-600 dark:text-stone-400">
                      <div className="flex justify-between">
                        <span>Dishes Subtotal:</span>
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          ₹{(order.subtotal || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Delivery Fee:</span>
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          ₹{(order.deliveryFee || 0).toFixed(2)}
                        </span>
                      </div>
                      {order.discount > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                          <span>Discount Applied:</span>
                          <span className="font-semibold">-₹{order.discount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-stone-200 dark:border-white/10 font-bold text-stone-900 dark:text-white text-sm">
                        <span>Final Payable:</span>
                        <span>₹{(order.totalAmount || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Bottom GPS Status Disclaimer */}
      <div className="pt-8 pb-4 text-center text-xs text-stone-500 dark:text-stone-400 flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-1.5 font-medium">
          <ShieldCheck size={14} className="text-stone-400 shrink-0" />
          <span>Keep tab active while on delivery. GPS updates every 8–10 seconds.</span>
        </div>
        <span className="text-[11px] text-stone-400 dark:text-stone-500">
          Note: GPS may pause if screen is locked or minimized.
        </span>
      </div>
      </>
      )}

      {/* ── TAB 2: COD CASH RECONCILIATION & MANAGER REGISTER ───────── */}
      {activeTab === "cod_register" && (
        <div className="space-y-6">
          {/* ── DELIVERY STAFF PERSONAL HANDOVER STATUS CARD ────────── */}
          {(() => {
            const myCollectedOrders = codSummary.collectedOrders.filter(
              (o) =>
                (currentStaffId && String(o.codPaymentHandler?.id) === String(currentStaffId)) ||
                (currentStaffPhone && o.codPaymentHandler?.phone === currentStaffPhone) ||
                (currentStaffName && o.codPaymentHandler?.name === currentStaffName)
            );

            const myUnsettledOrders = myCollectedOrders.filter((o) => !o.codPaymentHandler?.settledWithManager);
            const myUnsettledTotal = myUnsettledOrders.reduce(
              (sum, o) => sum + (o.codPaymentHandler?.amount || o.totalAmount || 0),
              0
            );
            const mySettledOrders = myCollectedOrders.filter((o) => o.codPaymentHandler?.settledWithManager);
            const mySettledTotal = mySettledOrders.reduce(
              (sum, o) => sum + (o.codPaymentHandler?.amount || o.totalAmount || 0),
              0
            );

            if (myCollectedOrders.length === 0 && isManager) return null;

            return (
              <div
                className={`p-4 sm:p-5 rounded-2xl border transition shadow-sm ${
                  myUnsettledTotal > 0
                    ? "bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 border-amber-500/30"
                    : "bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 border-emerald-500/30"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        myUnsettledTotal > 0
                          ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                          : "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      <Wallet size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-sm text-stone-900 dark:text-white">
                          My Cash Collection & Handover Status
                        </span>
                        <span className="text-xs text-stone-400">•</span>
                        <span className="text-xs text-stone-500 dark:text-stone-300 font-semibold">
                          Staff: <strong>{currentStaffName}</strong>
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 max-w-xl leading-relaxed">
                        {myUnsettledTotal > 0
                          ? `You currently hold ₹${myUnsettledTotal.toFixed(2)} cash in hand from ${myUnsettledOrders.length} COD order(s). Please deposit this cash with the manager at the counter to clear your balance.`
                          : `All cash collected by you today (₹${mySettledTotal.toFixed(2)}) has been handed over and confirmed settled by the manager! Your cash balance is completely clear.`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        {myUnsettledTotal > 0 ? "Cash to Hand Over" : "Balance in Hand"}
                      </span>
                      <span
                        className={`text-xl font-black ${
                          myUnsettledTotal > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        ₹{myUnsettledTotal.toFixed(2)}
                      </span>
                    </div>
                    <span
                      className={`px-3 py-1.5 rounded-xl font-extrabold text-xs flex items-center gap-1.5 border ${
                        myUnsettledTotal > 0
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                      }`}
                    >
                      {myUnsettledTotal > 0 ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                          <span>Pending Handover</span>
                        </>
                      ) : (
                        <>
                          <Check size={14} className="text-emerald-500" />
                          <span>All Handed Over</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {isManager && (
            <>
              {/* Reconciliation Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#10141f] p-5 rounded-2xl border border-stone-200/90 dark:border-white/10 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block">
                    Total COD Cash Collected
                  </span>
                  <div className="text-2xl font-black text-stone-900 dark:text-white">
                    ₹{codSummary.totalCollected.toFixed(2)}
                  </div>
                  <span className="text-[11px] text-stone-400">{codSummary.collectedOrders.length} orders recorded</span>
                </div>

                <div className="bg-amber-50 dark:bg-amber-950/20 p-5 rounded-2xl border border-amber-200 dark:border-amber-500/30 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 block">
                    Pending Manager Handover
                  </span>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
                    ₹{codSummary.totalUnsettled.toFixed(2)}
                  </div>
                  <span className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
                    {codSummary.unsettledOrders.length} orders in drivers' hands
                  </span>
                </div>

                <div className="bg-emerald-50 dark:bg-emerald-950/20 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block">
                    Settled with Manager
                  </span>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                    ₹{codSummary.totalSettled.toFixed(2)}
                  </div>
                  <span className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
                    {codSummary.settledOrders.length} orders settled & deposited
                  </span>
                </div>

                <div className="bg-white dark:bg-[#10141f] p-5 rounded-2xl border border-stone-200/90 dark:border-white/10 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block">
                    Active Drivers with Cash
                  </span>
                  <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                    {codSummary.staffList.filter((s) => s.unsettledAmount > 0).length}
                  </div>
                  <span className="text-[11px] text-stone-400">
                    across {codSummary.staffList.length} staff members
                  </span>
                </div>
              </div>

              {/* Staff Breakdown Table / Cards */}
              <div className="bg-white dark:bg-[#10141f] rounded-2xl border border-stone-200/90 dark:border-white/10 overflow-hidden shadow-xs">
                <div className="p-4 sm:p-5 border-b border-stone-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-extrabold text-base text-stone-900 dark:text-white flex items-center gap-2">
                      <Wallet size={18} className="text-amber-500" />
                      <span>Delivery Staff Cash Balances & Handover</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      Real-time record of which delivery boy collected what cash amount and handover status.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    {codSummary.totalUnsettled > 0 && (
                      <Tooltip content="Confirm deposit of all collected cash into the restaurant cash register" placement="top">
                        <button
                          onClick={() =>
                            handleSettleCash(
                              codSummary.unsettledOrders.map((o) => o._id),
                              "All Active Drivers"
                            )
                          }
                          disabled={updatingId !== null}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition shadow-xs cursor-pointer disabled:opacity-50"
                        >
                          <Check size={14} />
                          <span>Settle All Pending (₹{codSummary.totalUnsettled.toFixed(2)})</span>
                        </button>
                      </Tooltip>
                    )}

                    <Tooltip content="Export an Excel/CSV audit spreadsheet of all COD orders, handlers, and settlement logs" placement="top">
                      <button
                        onClick={downloadCodReport}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-stone-200 text-xs font-bold transition cursor-pointer"
                      >
                        <FileSpreadsheet size={14} className="text-emerald-500" />
                        <span>Export CSV Report</span>
                      </button>
                    </Tooltip>
                  </div>
                </div>

                {codSummary.staffList.length === 0 ? (
                  <div className="p-8 text-center text-xs text-stone-400">
                    No COD cash collections recorded yet today.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 dark:divide-white/5">
                    {codSummary.staffList.map((staff, idx) => (
                      <div
                        key={idx}
                        className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/50 dark:hover:bg-white/[0.01] transition"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold flex items-center justify-center shrink-0">
                            <User size={18} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-stone-900 dark:text-white">
                                {staff.staffName}
                              </span>
                              {staff.staffPhone && (
                                <span className="text-xs text-stone-400 font-mono">
                                  ({staff.staffPhone})
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              Handled {staff.orderIds.length} COD orders • Total Collected: ₹{staff.totalCollected.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 self-end md:self-auto">
                          <div className="text-right">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                              Cash in Hand
                            </span>
                            <span
                              className={`text-base font-black ${
                                staff.unsettledAmount > 0
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                              }`}
                            >
                              ₹{staff.unsettledAmount.toFixed(2)}
                            </span>
                          </div>

                          {staff.unsettledAmount > 0 ? (
                            <Tooltip content={`Confirm receipt of physical cash from ${staff.staffName} into register`} placement="top">
                              <button
                                onClick={() => handleSettleCash(staff.orderIds, staff.staffName)}
                                disabled={updatingId !== null}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                              >
                                <Check size={14} />
                                <span>Confirm Handover & Settle (₹{staff.unsettledAmount.toFixed(2)})</span>
                              </button>
                            </Tooltip>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                              <Check size={14} className="text-emerald-500" />
                              <span>All Cash Handed Over</span>
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Order-by-Order COD Cash Log */}
          <div className="bg-white dark:bg-[#10141f] rounded-2xl border border-stone-200/90 dark:border-white/10 overflow-hidden shadow-xs">
            <div className="p-4 sm:p-5 border-b border-stone-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-sm text-stone-900 dark:text-white uppercase tracking-wider">
                  {isManager ? "Individual COD Orders Cash Audit Log" : "My COD Orders Cash Audit Log"} ({codSummary.collectedOrders.length})
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  {isManager
                    ? "Order-by-order breakdown of collected cash and settlement status."
                    : "Order-by-order history of cash collected by you and manager verification."}
                </p>
              </div>
              <button
                onClick={downloadCodReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-stone-200 text-xs font-bold transition cursor-pointer self-start sm:self-auto"
              >
                <FileSpreadsheet size={14} className="text-emerald-500" />
                <span>Export CSV Report</span>
              </button>
            </div>

            <div className="divide-y divide-stone-100 dark:divide-white/5">
              {codSummary.collectedOrders.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-400">
                  {isManager ? "No collected COD orders found." : "No collected COD orders found for your profile today."}
                </div>
              ) : (
                codSummary.collectedOrders.map((o) => {
                  const handler = o.codPaymentHandler || {};
                  const isSettled = Boolean(handler.settledWithManager);
                  return (
                    <div
                      key={o._id}
                      className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-stone-900 dark:text-white bg-stone-100 dark:bg-white/10 px-2 py-0.5 rounded">
                            #{o.orderId || o._id}
                          </span>
                          <span className="font-bold text-stone-800 dark:text-stone-200">
                            {o.address?.fullName || "Customer"}
                          </span>
                          <span className="text-stone-400">•</span>
                          <span className="text-stone-500 dark:text-stone-400">
                            {o.address?.city || o.address?.street || "Destination"}
                          </span>
                        </div>
                        <div className="text-stone-500 dark:text-stone-400 flex items-center gap-2 flex-wrap">
                          <span>
                            Collected by: <strong className="text-stone-700 dark:text-stone-300">{handler.name || "Delivery Staff"}</strong>
                          </span>
                          {handler.collectedAt && (
                            <span>
                              • {new Date(handler.collectedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          )}
                          {isSettled && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              • Settled with Manager {handler.settledAt ? `at ${new Date(handler.settledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end md:self-auto flex-wrap justify-end">
                        <div className="text-right">
                          <span className="text-sm font-black text-stone-900 dark:text-white">
                            ₹{(handler.amount || o.totalAmount || 0).toFixed(2)}
                          </span>
                          <div className="flex items-center gap-1 mt-0.5">
                            {isSettled ? (
                              <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 flex items-center gap-1">
                                <Check size={11} />
                                <span>Handed Over & Settled</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                                ⚠️ In Driver's Wallet (Pending Handover)
                              </span>
                            )}
                          </div>
                        </div>

                        {isManager && !isSettled && (
                          <button
                            onClick={() => handleSettleCash(o._id, handler.name || "Delivery Staff")}
                            disabled={updatingId !== null}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs cursor-pointer transition shadow-xs disabled:opacity-50 flex items-center gap-1"
                          >
                            <Check size={13} />
                            <span>Confirm Handover</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
      {/* ── SECURE DELIVERY HANDOVER OTP MODAL ────────────────────────── */}
      {handoverModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeHandoverModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="handover-modal-title"
            className="bg-white dark:bg-[#151926] rounded-3xl border border-stone-200 dark:border-white/10 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-5 relative"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h3 id="handover-modal-title" className="text-base font-extrabold text-stone-900 dark:text-white">
                    Verify Customer Handover
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 font-mono">
                    Order #{handoverModalOrder.orderId || handoverModalOrder._id.slice(-6).toUpperCase()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeHandoverModal}
                disabled={handoverSubmitting}
                aria-label="Close Handover Dialog"
                className="min-w-[44px] min-h-[44px] -mr-1 -mt-1 rounded-2xl bg-stone-100 dark:bg-white/5 hover:bg-stone-200 dark:hover:bg-white/10 text-stone-500 transition cursor-pointer disabled:opacity-40 flex items-center justify-center"
              >
                <X size={20} />
              </button>
            </div>

            {/* Recipient / Address Summary */}
            <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/5 text-xs space-y-1.5">
              <div className="flex items-center justify-between font-bold text-stone-900 dark:text-white">
                <span className="truncate">{handoverModalOrder.address?.fullName || "Customer"}</span>
                {handoverModalOrder.address?.phone && (
                  <span className="font-mono text-stone-500 text-[11px]">{handoverModalOrder.address.phone}</span>
                )}
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                {[handoverModalOrder.address?.street, handoverModalOrder.address?.city].filter(Boolean).join(", ")}
              </p>
            </div>

            {/* COD Cash Collection Notice if applicable */}
            {isOrderCod(handoverModalOrder) && !isCashCollected(handoverModalOrder) && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-2.5">
                <Banknote size={18} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="min-w-0">
                  <p className="font-extrabold">Cash Collection Required</p>
                  <p className="text-[11px] mt-0.5 leading-relaxed">
                    Collect <span className="font-bold underline">₹{Number(handoverModalOrder.totalAmount || 0).toFixed(2)}</span> in cash from customer upon verifying the code.
                  </p>
                </div>
              </div>
            )}

            {/* Verification Form */}
            <form onSubmit={handleVerifyHandoverModal} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  4-Digit Handover Code (OTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  autoFocus
                  value={handoverOtpCode}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, "").slice(0, 4);
                    setHandoverOtpCode(clean);
                    if (handoverError) setHandoverError("");
                  }}
                  placeholder="0000"
                  className="w-full text-center font-mono text-3xl font-black tracking-[0.5em] py-3.5 px-4 min-h-[56px] rounded-2xl border-2 border-emerald-500/40 focus:border-emerald-500 focus:outline-hidden bg-stone-50 dark:bg-black/30 text-stone-900 dark:text-white transition shadow-inner"
                  disabled={handoverSubmitting}
                />
                <p className="text-[11px] text-stone-500 text-center">
                  Ask the customer to read the 4-digit code displayed on their live tracking screen.
                </p>
              </div>

              {/* Error / Attempt Warning Banner */}
              {handoverError && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{handoverError}</p>
                    {handoverRemainingAttempts !== null && (
                      <p className="text-[11px] mt-0.5">
                        {handoverRemainingAttempts} verification attempt{handoverRemainingAttempts === 1 ? "" : "s"} remaining before lockout.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeHandoverModal}
                  disabled={handoverSubmitting}
                  className="flex-1 min-h-[48px] py-3.5 px-4 rounded-xl border border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 font-bold text-xs sm:text-sm hover:bg-stone-100 dark:hover:bg-white/5 transition cursor-pointer disabled:opacity-40 flex items-center justify-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={handoverSubmitting || handoverOtpCode.trim().length !== 4}
                  className="flex-1 min-h-[48px] py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {handoverSubmitting ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>Verify & Deliver</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


    </div>
  );
}
