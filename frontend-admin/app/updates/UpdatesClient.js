"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  Inbox,
  Megaphone,
} from "lucide-react";

const STORAGE_KEY = "dismissed_partner_notices";

function readStoredNotices() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((id) => id !== undefined && id !== null && String(id).trim() !== "")
      : [];
  } catch {
    return [];
  }
}

function writeStoredNotices(notices) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notices));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export default function UpdatesClient() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeCategory, setActiveCategory] = useState("all");
  const [readNotices, setReadNotices] = useState([]);
  const fetchAbortRef = useRef(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/updates");
    }
  }, [status, router]);

  useEffect(() => {
    setReadNotices(readStoredNotices());
  }, []);

  const fetchMessages = useCallback(async () => {
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/messages?target=restaurants", {
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Failed to load messages (HTTP ${res.status}).`);
      }
      let data;
      try {
        data = await res.json();
      } catch {
        throw new Error("Received an invalid response while loading messages.");
      }
      if (!data?.success) {
        throw new Error(data?.error || data?.message || "Failed to load messages.");
      }
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
      console.error("Failed to load messages", err);
      setError(err?.message || "Unable to load messages. Please try again.");
    } finally {
      if (fetchAbortRef.current === controller) {
        setLoading(false);
        fetchAbortRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    if (session?.user) {
      fetchMessages();
    }
    return () => {
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
        fetchAbortRef.current = null;
      }
    };
  }, [session, fetchMessages]);

  async function markAsRead(rawMsgId) {
    if (rawMsgId === undefined || rawMsgId === null || String(rawMsgId).trim() === "") {
      setError("Cannot acknowledge this notice because its ID is missing.");
      return;
    }
    const msgId = String(rawMsgId);
    const recipientId =
      session?.user?.restaurantId || session?.user?.id || session?.user?.email;
    if (!recipientId) {
      setError("Cannot acknowledge this notice because your partner account ID is unavailable.");
      return;
    }
    if (readNotices.some((id) => String(id) === msgId)) return;

    setError(null);
    const updated = [...readNotices, msgId];
    setReadNotices(updated);
    writeStoredNotices(updated);

    try {
      const res = await fetch(`/api/messages/${encodeURIComponent(msgId)}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId }),
      });
      if (!res.ok) {
        throw new Error(`Failed to acknowledge notice (HTTP ${res.status}).`);
      }
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        let data;
        try {
          data = await res.json();
        } catch {
          throw new Error("Received an invalid response while acknowledging notice.");
        }
        if (data && data.success === false) {
          throw new Error(data.error || data.message || "Failed to acknowledge notice.");
        }
      }
    } catch (err) {
      console.error("Failed to acknowledge notice", err);
      setReadNotices((prev) => prev.filter((id) => String(id) !== msgId));
      writeStoredNotices(
        readStoredNotices().filter((id) => String(id) !== msgId)
      );
      setError(err?.message || "Failed to acknowledge notice. Please try again.");
    }
  }

  const categories = [
    { id: "all", label: "All Messages" },
    { id: "announcement", label: "Announcements" },
    { id: "important", label: "Important" },
    { id: "general", label: "General" },
  ];

  const filtered =
    activeCategory === "all"
      ? messages
      : messages.filter(
          (m) => (m?.messageType || "").toLowerCase() === activeCategory.toLowerCase()
        );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6 font-jakarta">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200/80 dark:border-white/10 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 text-xs font-bold mb-2 border border-orange-500/20">
            <Megaphone size={14} className="text-orange-500" />
            <span>PLATFORM DIRECTIVES & BROADCASTS</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-stone-900 dark:text-white">
            Partner Updates & Messages
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Official announcements, menu directives, and system notices from Superadmin.
          </p>
        </div>

        <button
          onClick={fetchMessages}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-white/5 border border-stone-200 dark:border-white/10 text-xs font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-white/10 transition shadow-xs active:scale-95 w-fit cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={13} className={loading ? "animate-spin text-orange-500" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
        >
          <p className="font-medium">{error}</p>
          <button
            type="button"
            onClick={fetchMessages}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition w-fit cursor-pointer shrink-0 disabled:opacity-60"
          >
            <RefreshCw size={13} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-3.5 py-1.5 min-h-[40px] rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer active:scale-95 ${
              activeCategory === cat.id
                ? "bg-orange-500 text-white shadow-xs"
                : "bg-white dark:bg-white/5 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white border border-stone-200/80 dark:border-white/10"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Feed */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-2 text-orange-500">
          <RefreshCw className="animate-spin w-7 h-7" />
          <p className="text-xs text-stone-500 dark:text-stone-400">Loading messages...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-white/10 rounded-2xl p-12 text-center text-stone-500 dark:text-stone-400 shadow-xs">
          <Inbox className="w-10 h-10 mx-auto mb-2 text-stone-500 dark:text-stone-400" />
          <p className="font-bold text-sm text-stone-800 dark:text-stone-200">No messages in this category</p>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">New notices from the platform will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((msg, idx) => {
            const rawId = msg?.id ?? msg?._id;
            const msgId =
              rawId !== undefined && rawId !== null && String(rawId).trim() !== ""
                ? String(rawId)
                : null;
            const isRead = msgId ? readNotices.some((id) => String(id) === msgId) : false;
            return (
              <div
                key={msgId || `notice-${idx}`}
                className={`bg-white dark:bg-stone-900 border rounded-2xl p-5 sm:p-6 transition shadow-xs ${
                  isRead
                    ? "border-stone-200/80 dark:border-white/5 opacity-85"
                    : "border-orange-500/40 dark:border-orange-500/30 ring-1 ring-orange-500/20"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-500/20">
                      {msg.messageType || "ANNOUNCEMENT"}
                    </span>
                    {msg.priority === "high" && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
                        High Priority
                      </span>
                    )}
                    {isRead ? (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 size={12} /> Acknowledged
                      </span>
                    ) : (
                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-bold">
                        ● Unread
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-stone-500 dark:text-stone-400 font-medium flex items-center gap-1 font-mono">
                    <Clock size={12} /> {msg.date}
                  </span>
                </div>

                <h3 className="text-base font-bold text-stone-900 dark:text-white mt-1 mb-2">
                  {msg.title}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed mb-4">
                  {msg.content}
                </p>

                <div className="pt-3 border-t border-stone-100 dark:border-white/5 flex items-center justify-end">
                  {!isRead && msgId ? (
                    <button
                      onClick={() => markAsRead(msgId)}
                      className="px-3.5 py-1.5 min-h-[40px] rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 active:scale-95 cursor-pointer"
                    >
                      <CheckCircle2 size={13} />
                      <span>Acknowledge</span>
                    </button>
                  ) : isRead ? (
                    <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">Recorded</span>
                  ) : (
                    <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">Unavailable</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
