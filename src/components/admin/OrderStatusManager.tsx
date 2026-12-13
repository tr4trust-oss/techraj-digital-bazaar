"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export function OrderStatusManager({
  orderId,
  currentStatus,
  fulfillmentStatus,
}: {
  orderId: string;
  currentStatus: string;
  fulfillmentStatus?: string;
}) {
  const [status, setStatus] = useState(currentStatus);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const router = useRouter();

  const updateStatus = async (newStatus: string) => {
    setLoading(true);
    setError("");
    setInfoMsg("");

    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, updates: { status: newStatus } }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update status");
      }

      setStatus(newStatus);
      if (data.message) setInfoMsg(data.message);
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Failed to update status");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Update Status
        </label>
        <select
          value={status}
          onChange={(e) => updateStatus(e.target.value)}
          disabled={loading}
          className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-slate-50 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
        >
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed (Approve &amp; Deliver)</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {fulfillmentStatus && (
        <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
          <span className="text-slate-500 font-medium">Fulfillment State:</span>
          <span className="font-bold uppercase text-slate-800">{fulfillmentStatus}</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center text-sm text-indigo-600 gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Updating &amp; fulfilling...
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
          {error}
        </div>
      )}

      {infoMsg && !error && !loading && (
        <div className="p-3 bg-emerald-50 text-emerald-700 text-xs rounded-lg border border-emerald-200">
          {infoMsg}
        </div>
      )}

      {status === "completed" && !loading && !infoMsg && (
        <div className="p-3 bg-green-50 text-green-700 text-xs rounded-lg border border-green-200">
          Order completed. Digital keys/downloads delivered and customer notified by email.
        </div>
      )}

      {status === "cancelled" && !loading && (
        <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
          Order cancelled. Customer has been notified by email.
        </div>
      )}
    </div>
  );
}
