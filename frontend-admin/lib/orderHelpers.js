import toast from "react-hot-toast";

const IST_TIME_ZONE = "Asia/Kolkata";

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getIstDateString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function formatIstDateTime(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleString("en-IN", { timeZone: IST_TIME_ZONE });
  }
  return d.toLocaleString("en-IN", { timeZone: IST_TIME_ZONE });
}

export function formatOrderId(order) {
  if (!order) return "#PET-0000";
  const rawId = (order.orderId || order._id || "").toString().trim();
  if (rawId.startsWith("ORD_")) {
    const parts = rawId.split("_");
    if (parts.length >= 3 && parts[parts.length - 1]) {
      return `#PET-${parts[parts.length - 1].toUpperCase()}`;
    }
    const clean = rawId.replace(/^ORD_/i, "");
    if (clean.length > 8) {
      return `#PET-${clean.slice(-6).toUpperCase()}`;
    }
    return `#PET-${clean.toUpperCase()}`;
  }
  if (rawId.startsWith("PET-")) {
    const clean = rawId.replace(/^PET-/i, "");
    if (clean.length > 8) {
      return `#PET-${clean.slice(-6).toUpperCase()}`;
    }
    return `#${rawId.toUpperCase()}`;
  }
  if (rawId.length > 10) {
    return `#PET-${rawId.slice(-6).toUpperCase()}`;
  }
  return rawId ? `#${rawId.toUpperCase()}` : "#PET-0000";
}

export function checkIsPickup(order) {
  if (!order) return false;
  if (order.orderType === "pickup") return true;
  const method = String(order.paymentMethod || "").toLowerCase();
  const notes = String(order.notes || "").toLowerCase();
  const addressType = String(order.address?.addressType || "").toLowerCase();
  return (
    method.includes("pickup") ||
    method.includes("cop") ||
    notes.includes("[pickup]") ||
    addressType.includes("pickup")
  );
}

// Live elapsed kitchen timer helper with progressive urgency colors
export function getOrderElapsedInfo(createdAt, status, updatedAt) {
  if (status === "delivered") {
    let completionText = "Delivered";
    if (updatedAt && createdAt) {
      const updatedMs = new Date(updatedAt).getTime();
      const createdMs = new Date(createdAt).getTime();
      if (Number.isFinite(updatedMs) && Number.isFinite(createdMs)) {
        const totalMins = Math.max(1, Math.round((updatedMs - createdMs) / 60000));
        completionText = `Delivered (${totalMins}m)`;
      }
    }
    return {
      text: `✓ ${completionText}`,
      color:
        "bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800/80 dark:text-stone-300 dark:border-white/10 font-semibold",
      urgent: false,
    };
  }

  if (status === "cancelled") {
    return {
      text: "✕ Cancelled",
      color:
        "bg-stone-100 text-stone-500 border-stone-200 dark:bg-stone-900/60 dark:text-stone-400 dark:border-white/5",
      urgent: false,
    };
  }

  if (status === "ready") {
    return {
      text: "🍽️ Ready for Handoff",
      color:
        "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-500/30 font-semibold",
      urgent: false,
    };
  }

  if (status === "confirmed") {
    return {
      text: "✓ Confirmed",
      color:
        "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-500/30 font-semibold",
      urgent: false,
    };
  }

  if (status === "out_for_delivery") {
    return {
      text: "🛵 Dispatched (On Delivery)",
      color:
        "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-500/30 font-semibold",
      urgent: false,
    };
  }

  if (!createdAt) {
    return {
      text: "Just now",
      color:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-500/30",
      urgent: false,
    };
  }

  const createdMs = new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) {
    return {
      text: "Just now",
      color:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-500/30",
      urgent: false,
    };
  }

  const elapsedMs = Date.now() - createdMs;
  const elapsedMins = Math.floor(elapsedMs / 60000);

  if (elapsedMins < 1) {
    return {
      text: "< 1m",
      color:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-500/30",
      urgent: false,
    };
  }

  if (elapsedMins < 10) {
    return {
      text: `${elapsedMins}m ago`,
      color:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-500/30 font-semibold",
      urgent: false,
    };
  }

  if (elapsedMins < 20) {
    return {
      text: `⚠️ ${elapsedMins}m ago`,
      color:
        "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-500/30 font-bold",
      urgent: false,
    };
  }

  return {
    text: `🚨 ${elapsedMins}m (Delayed)`,
    color:
      "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-500/40 font-black animate-pulse",
    urgent: true,
  };
}

// Global Kitchen Order Ticket (KOT) standard thermal print slip
export function handlePrintKOT(order) {
  if (!order) return;
  const printWindow = window.open("", "_blank", "width=400,height=600");
  if (!printWindow) {
    toast.error("Pop-up blocked! Please allow pop-ups in your browser to print the KOT.");
    return;
  }

  try {
    printWindow.opener = null;
  } catch {}

  const dateStr = escapeHtml(formatIstDateTime(order.createdAt));
  const customer = escapeHtml(order.address?.fullName || order.user?.name || "Customer");
  const phone = escapeHtml(order.address?.phone || order.user?.phone || "N/A");
  const address = order.address?.street
    ? escapeHtml(`${order.address.street}${order.address.city ? `, ${order.address.city}` : ""}`)
    : "";
  const notes = order.notes ? escapeHtml(order.notes) : "";
  const uniqueId = escapeHtml(formatOrderId(order));
  const totalAmount = escapeHtml(
    Number.isFinite(Number(order.totalAmount)) ? Number(order.totalAmount) : order.totalAmount ?? 0
  );
  const paymentMode = String(order.paymentMethod || "").toLowerCase();
  const isCod = paymentMode.includes("cod") || paymentMode.includes("cash");
  const isPaid = String(order.paymentStatus || "").toLowerCase() === "paid";
  const paymentLabel = isCod
    ? isPaid
      ? "COD (COLLECTED)"
      : "COLLECT CASH (COD)"
    : isPaid
      ? "PAID ONLINE"
      : "PAYMENT PENDING";

  const itemsHtml = (order.items || [])
    .map((item) => {
      const qty = Number(item?.quantity) || 1;
      const price = Number(item?.price) || 0;
      const lineTotal = escapeHtml(price * qty);
      const itemName = escapeHtml(item?.name || "Item");
      const variantName = item?.variantName ? escapeHtml(item.variantName) : "";
      const servingLabel = item?.servingLabel ? escapeHtml(item.servingLabel) : "";
      return `
      <tr>
        <td style="font-weight: bold; width: 32px; vertical-align: top;">${escapeHtml(qty)}×</td>
        <td style="vertical-align: top;">
          <strong>${itemName}</strong>
          ${variantName ? `<br><small style="color:#555;">[${variantName}]</small>` : ""}
          ${servingLabel ? `<br><small style="color:#555;">Portion: ${servingLabel}</small>` : ""}
        </td>
        <td style="text-align: right; vertical-align: top; font-family: monospace;">₹${lineTotal}</td>
      </tr>
    `;
    })
    .join("");

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>KOT - ${uniqueId}</title>
        <style>
          @page { margin: 0; size: 80mm auto; }
          body { font-family: 'Courier New', monospace; font-size: 12px; margin: 8px; color: #000; }
          .center { text-align: center; }
          .divider { border-top: 1px dashed #000; margin: 6px 0; }
          .tag { display: inline-block; padding: 3px 8px; border: 2px solid #000; font-weight: bold; font-size: 15px; margin: 4px 0; }
          table { width: 100%; border-collapse: collapse; }
        </style>
      </head>
      <body>
        <div class="center">
          <h2 style="margin: 0; font-size: 16px;">पेट Protocols</h2>
          <p style="margin: 1px 0; font-size: 10px; text-transform: uppercase;">Kitchen Order Ticket (KOT)</p>
          <div class="tag">${uniqueId}</div>
          <p style="margin: 1px 0; font-size: 10px;">${dateStr}</p>
        </div>
        <div class="divider"></div>
        <p style="margin: 2px 0;"><strong>Customer:</strong> ${customer}</p>
        <p style="margin: 2px 0;"><strong>Phone:</strong> ${phone}</p>
        ${address ? `<p style="margin: 2px 0; font-size: 10px;"><strong>Address:</strong> ${address}</p>` : ""}
        ${notes ? `<p style="margin: 4px 0; background: #e5e5e5; padding: 4px; border-left: 3px solid #000;"><strong>NOTE:</strong> ${notes}</p>` : ""}
        <div class="divider"></div>
        <table>
          <thead>
            <tr style="border-bottom: 1px solid #000; text-align: left; font-size: 11px;">
              <th>QTY</th>
              <th>ITEM</th>
              <th style="text-align: right;">AMT</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        <div class="divider"></div>
        <table style="font-weight: bold; font-size: 13px;">
          <tr><td>Total:</td><td style="text-align: right; font-size: 15px;">₹${totalAmount}</td></tr>
          <tr><td>Payment:</td><td style="text-align: right; font-size: 11px;">${paymentLabel}</td></tr>
        </table>
        <div class="divider"></div>
        <p class="center" style="font-size: 9px; margin-top: 8px;">• Check dish seals before dispatch •</p>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 500);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
