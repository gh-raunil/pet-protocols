import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import Order from "@/models/Order";
import "@/models/User";
import { requireRestaurantAdmin } from "@/lib/authMiddleware";

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ALLOWED_RANGES = new Set(["all", "today", "24h", "7d", "30d"]);

function getIstDateKey(date) {
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function getIstDayBounds(dateKey) {
  return {
    start: new Date(`${dateKey}T00:00:00.000+05:30`),
    end: new Date(`${dateKey}T23:59:59.999+05:30`),
  };
}

function getIstHour(date) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return ist.getUTCHours();
}

function formatHourSlot(hour24) {
  const fmt = (h) => {
    const normalized = ((h % 24) + 24) % 24;
    const suffix = normalized >= 12 ? "PM" : "AM";
    const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
    return `${h12} ${suffix}`;
  };
  return `${fmt(hour24)} – ${fmt(hour24 + 1)}`;
}

function getRushLabel(percent) {
  if (percent >= 80) return "Peak Rush";
  if (percent >= 55) return "High Load";
  if (percent >= 30) return "Steady";
  return "Light";
}

function computeDeltaPercent(current, previous) {
  if (typeof previous !== "number" || !Number.isFinite(previous) || previous <= 0) {
    return null;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function summarizeOrders(orders) {
  let totalOrders = orders.length;
  let revenue = 0;
  let deliveredOrders = 0;
  for (const o of orders) {
    if (o.status !== "cancelled") {
      revenue += Number(o.totalAmount) || 0;
    }
    if (o.status === "delivered") {
      deliveredOrders += 1;
    }
  }
  const avgOrderValue = totalOrders > 0 ? Math.round(revenue / totalOrders) : 0;
  const fulfillmentRate = totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : 0;
  return { totalOrders, revenue, deliveredOrders, avgOrderValue, fulfillmentRate };
}

export async function GET(request) {
  try {
    const auth = await requireRestaurantAdmin({ allowStaff: true, requiredPermission: "dashboard_view" });
    if (auth.error) {
      return NextResponse.json({ success: false, message: auth.error }, { status: auth.status });
    }

    const { restaurant, restaurantId } = auth;
    await connectDB();

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date"); // optional YYYY-MM-DD
    const searchQuery = (searchParams.get("search") || "").trim();
    const rawRange = (searchParams.get("range") || "all").trim().toLowerCase();
    const range = ALLOWED_RANGES.has(rawRange) ? rawRange : "all";

    // Determine today's range in IST (Asia/Kolkata)
    const now = new Date();
    const todayIstKey = getIstDateKey(now);
    const { start: todayStart, end: todayEnd } = getIstDayBounds(todayIstKey);

    // If dateParam is provided, parse it in IST
    let selectedStart = todayStart;
    let selectedEnd = todayEnd;
    let isCustomDate = false;
    let selectedDateKey = todayIstKey;

    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const bounds = getIstDayBounds(dateParam);
      if (!Number.isNaN(bounds.start.getTime())) {
        selectedStart = bounds.start;
        selectedEnd = bounds.end;
        selectedDateKey = dateParam;
        isCustomDate = true;
      }
    }

    // Determine analytics range window + prior comparison window
    let rangeFilter = null;
    let prevRangeFilter = null;
    let comparisonLabel = null;

    if (range === "today") {
      rangeFilter = { $gte: todayStart, $lte: todayEnd };
      const yesterdayKey = getIstDateKey(new Date(todayStart.getTime() - DAY_MS / 2));
      const prevBounds = getIstDayBounds(yesterdayKey);
      prevRangeFilter = { $gte: prevBounds.start, $lte: prevBounds.end };
      comparisonLabel = "vs yesterday";
    } else if (range === "24h") {
      const start = new Date(now.getTime() - DAY_MS);
      const prevStart = new Date(start.getTime() - DAY_MS);
      rangeFilter = { $gte: start, $lte: now };
      prevRangeFilter = { $gte: prevStart, $lt: start };
      comparisonLabel = "vs prior 24h";
    } else if (range === "7d") {
      const start = new Date(now.getTime() - 7 * DAY_MS);
      const prevStart = new Date(start.getTime() - 7 * DAY_MS);
      rangeFilter = { $gte: start, $lte: now };
      prevRangeFilter = { $gte: prevStart, $lt: start };
      comparisonLabel = "vs prior 7d";
    } else if (range === "30d") {
      const start = new Date(now.getTime() - 30 * DAY_MS);
      const prevStart = new Date(start.getTime() - 30 * DAY_MS);
      rangeFilter = { $gte: start, $lte: now };
      prevRangeFilter = { $gte: prevStart, $lt: start };
      comparisonLabel = "vs prior 30d";
    }

    const rangeOrderQuery = {
      restaurant: restaurantId,
      ...(rangeFilter ? { createdAt: rangeFilter } : {}),
    };

    // Queries
    const [
      totalProducts,
      allOrdersSummary,
      todayOrdersList,
      selectedOrdersList,
      rangeOrdersList,
      prevRangeOrdersList,
    ] = await Promise.all([
      Product.countDocuments({ restaurant: restaurantId }),
      Order.find({ restaurant: restaurantId }).select("totalAmount status").lean(),
      Order.find({
        restaurant: restaurantId,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      }).select("totalAmount status").lean(),
      Order.find({
        restaurant: restaurantId,
        createdAt: { $gte: selectedStart, $lte: selectedEnd },
      }).select("totalAmount status").lean(),
      Order.find(rangeOrderQuery).select("totalAmount status createdAt items").lean(),
      prevRangeFilter
        ? Order.find({ restaurant: restaurantId, createdAt: prevRangeFilter })
            .select("totalAmount status")
            .lean()
        : Promise.resolve(null),
    ]);

    const allStats = summarizeOrders(allOrdersSummary);
    const todayStats = summarizeOrders(todayOrdersList);
    const selectedStats = summarizeOrders(selectedOrdersList);
    const rangeStats = summarizeOrders(rangeOrdersList);

    let comparison = null;
    if (prevRangeOrdersList) {
      const prevStats = summarizeOrders(prevRangeOrdersList);
      comparison = {
        label: comparisonLabel,
        revenueChange: computeDeltaPercent(rangeStats.revenue, prevStats.revenue),
        ordersChange: computeDeltaPercent(rangeStats.totalOrders, prevStats.totalOrders),
        aovChange: computeDeltaPercent(rangeStats.avgOrderValue, prevStats.avgOrderValue),
        fulfillmentChange:
          prevStats.totalOrders > 0 && rangeStats.totalOrders > 0
            ? rangeStats.fulfillmentRate - prevStats.fulfillmentRate
            : null,
        previousOrders: prevStats.totalOrders,
        previousRevenue: prevStats.revenue,
      };
    }

    // Aggregate Top Items & Peak Hours (IST) from active range's non-cancelled orders
    const itemMap = new Map();
    const hourCounts = new Array(24).fill(0);

    for (const order of rangeOrdersList) {
      if (order.status === "cancelled") continue;

      if (order.createdAt) {
        const dt = new Date(order.createdAt);
        if (!Number.isNaN(dt.getTime())) {
          hourCounts[getIstHour(dt)] += 1;
        }
      }

      if (Array.isArray(order.items)) {
        for (const item of order.items) {
          const key = item.product ? String(item.product) : (item.name || "Unknown Item").trim().toLowerCase();
          const qty = Math.max(0, Number(item.quantity) || 0);
          const itemRevenue = (Number(item.price) || 0) * qty;
          const existing = itemMap.get(key) || {
            id: item.product ? String(item.product) : key,
            name: item.name || "Unknown Item",
            sales: 0,
            revenue: 0,
          };
          existing.sales += qty;
          existing.revenue += itemRevenue;
          itemMap.set(key, existing);
        }
      }
    }

    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.sales - a.sales || b.revenue - a.revenue)
      .slice(0, 5)
      .map((item) => ({
        ...item,
        revenue: Math.round(item.revenue),
      }));

    const maxHourOrders = Math.max(...hourCounts, 0);
    const peakHours =
      maxHourOrders > 0
        ? hourCounts
            .map((count, hour) => ({ hour24: hour, orders: count }))
            .filter((slot) => slot.orders > 0)
            .sort((a, b) => b.orders - a.orders || a.hour24 - b.hour24)
            .slice(0, 5)
            .map((slot) => {
              const percent = Math.round((slot.orders / maxHourOrders) * 100);
              return {
                hour: formatHourSlot(slot.hour24),
                hour24: slot.hour24,
                orders: slot.orders,
                percent,
                label: getRushLabel(percent),
              };
            })
        : [];

    // Fetch recent orders for selected date (or today)
    let recentQuery = {
      restaurant: restaurantId,
    };

    if (!searchQuery) {
      recentQuery.createdAt = { $gte: selectedStart, $lte: selectedEnd };
    } else {
      const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const stripped = searchQuery.replace(/^#/, "").trim();
      const cleanId = stripped.replace(/^PET-/i, "").replace(/^ORD_/i, "").trim();

      const orConditions = [
        { "address.fullName": { $regex: escapeRegex(searchQuery), $options: "i" } },
        { "address.phone": { $regex: escapeRegex(stripped), $options: "i" } },
        { orderId: { $regex: escapeRegex(stripped), $options: "i" } },
      ];

      if (cleanId) {
        orConditions.push({ orderId: { $regex: escapeRegex(cleanId), $options: "i" } });
        orConditions.push({
          $expr: {
            $regexMatch: {
              input: { $toString: "$_id" },
              regex: escapeRegex(cleanId),
              options: "i",
            },
          },
        });
      }

      recentQuery.$or = orConditions;
      if (isCustomDate) {
        recentQuery.createdAt = { $gte: selectedStart, $lte: selectedEnd };
      }
    }

    let recentOrders = await Order.find(recentQuery)
      .populate("user", "name email phone")
      .sort({ createdAt: -1 })
      .lean();

    // Fallback: If searching by orderId or customer and 0 results found in filtered date, search across all dates
    if (recentOrders.length === 0 && searchQuery && recentQuery.createdAt) {
      const fallbackQuery = { ...recentQuery };
      delete fallbackQuery.createdAt;
      recentOrders = await Order.find(fallbackQuery)
        .populate("user", "name email phone")
        .sort({ createdAt: -1 })
        .lean();
    }

    // Fallback: If no orders exist on today yet, and it's not a custom date filter, show the 5 most recent orders
    if (recentOrders.length === 0 && !isCustomDate && !searchQuery) {
      recentOrders = await Order.find({ restaurant: restaurantId })
        .populate("user", "name email phone")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();
    }

    return NextResponse.json({
      success: true,
      stats: {
        restaurantName: restaurant.name,
        restaurantSlug: restaurant.slug,
        restaurantStatus: restaurant.status,
        restaurantCreatedAt: restaurant.createdAt || null,
        totalProducts,
        totalOrders: allStats.totalOrders,
        totalRevenue: allStats.revenue,
        deliveredOrders: allStats.deliveredOrders,
        todayOrders: todayStats.totalOrders,
        todayRevenue: todayStats.revenue,
        todayDeliveredOrders: todayStats.deliveredOrders,
        selectedDateOrders: selectedStats.totalOrders,
        selectedDateRevenue: selectedStats.revenue,
        selectedDateDeliveredOrders: selectedStats.deliveredOrders,
        selectedDate: selectedDateKey,
        range,
        rangeOrders: rangeStats.totalOrders,
        rangeRevenue: rangeStats.revenue,
        rangeDeliveredOrders: rangeStats.deliveredOrders,
        comparison,
        topItems,
        peakHours,
      },
      recentOrders,
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
