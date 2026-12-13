"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  FileDown,
  ExternalLink,
  Mail,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Eye,
  EyeOff,
  Activity,
  Loader2,
} from "lucide-react";

interface Props {
  orderId: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  fulfilledAt: string | null;
  deliveries: any[];
  fulfillmentLogs: any[];
  emailLogs: any[];
}

export function OrderDigitalFulfillmentPanel({
  orderId,
  orderStatus,
  paymentStatus,
  fulfillmentStatus,
  fulfilledAt,
  deliveries,
  fulfillmentLogs,
  emailLogs,
}: Props) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyText = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleRetryFulfillment = async () => {
    setRetrying(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/retry-fulfillment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to retry fulfillment");
      }
      setFeedback({ type: "success", text: data.message || "Fulfillment completed!" });
      router.refresh();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Retry failed" });
    } finally {
      setRetrying(false);
    }
  };

  const handleResendEmail = async () => {
    setResendingEmail(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/retry-fulfillment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retryEmailOnly: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to resend email");
      }
      setFeedback({ type: "success", text: data.message || "Delivery email sent!" });
      router.refresh();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Email resend failed" });
    } finally {
      setResendingEmail(false);
    }
  };

  const showRetryButton =
    fulfillmentStatus === "failed" ||
    fulfillmentStatus === "partial" ||
    (paymentStatus === "paid" && fulfillmentStatus !== "fulfilled");

  const statusColors: Record<string, string> = {
    fulfilled: "bg-emerald-100 text-emerald-700 border-emerald-200",
    pending: "bg-amber-100 text-amber-700 border-amber-200",
    processing: "bg-blue-100 text-blue-700 border-blue-200",
    partial: "bg-purple-100 text-purple-700 border-purple-200",
    failed: "bg-red-100 text-red-700 border-red-200",
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 bg-gradient-to-r from-indigo-50 to-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-indigo-600" />
          <h3 className="font-semibold text-slate-900">Digital Delivery &amp; Fulfillment</h3>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase border ${
              statusColors[fulfillmentStatus] || "bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            {fulfillmentStatus || "pending"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showRetryButton && (
            <button
              onClick={handleRetryFulfillment}
              disabled={retrying}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {retrying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Retry Failed Fulfillment
            </button>
          )}
          {deliveries.length > 0 && (
            <button
              onClick={handleResendEmail}
              disabled={resendingEmail}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {resendingEmail ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )}
              Resend Delivery Email
            </button>
          )}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {feedback && (
          <div
            className={`p-3 rounded-xl text-sm flex items-center gap-2 border ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Fulfillment meta */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-500 block mb-0.5">Order / Payment</span>
            <span className="font-bold text-slate-800 uppercase">
              {orderStatus} / {paymentStatus}
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-500 block mb-0.5">Fulfilled At</span>
            <span className="font-bold text-slate-800">
              {fulfilledAt ? new Date(fulfilledAt).toLocaleString() : "Not yet fulfilled"}
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-500 block mb-0.5">Email Delivery</span>
            <span className="font-bold text-slate-800">
              {emailLogs.length === 0
                ? "No email sent yet"
                : emailLogs.some((e) => e.status === "sent")
                  ? `Sent (${emailLogs[0].recipient_email})`
                  : `Failed: ${emailLogs[0].last_error || "Error"}`}
            </span>
          </div>
        </div>

        {/* Delivered Assets */}
        <div>
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
            Delivered Digital Assets ({deliveries.length})
          </h4>
          {deliveries.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-sm text-slate-500">
              No digital keys or downloads delivered yet.{" "}
              {orderStatus === "pending"
                ? "Approving this order as Completed will automatically trigger delivery."
                : ""}
            </div>
          ) : (
            <div className="space-y-3">
              {deliveries.map((d) => (
                <div
                  key={d.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          d.delivery_type === "digital_key"
                            ? "bg-indigo-100 text-indigo-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {d.delivery_type === "digital_key" ? "Digital Key" : "Download / Access"}
                      </span>
                      <span className="font-semibold text-sm text-slate-900">
                        {d.product?.name || "Digital Product"}
                      </span>
                      {d.variant?.variant_name && (
                        <span className="text-xs text-slate-500">
                          ({d.variant.variant_name})
                        </span>
                      )}
                    </div>

                    {d.delivery_type === "digital_key" && d.delivered_key_snapshot && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <code className="px-2.5 py-1 rounded bg-white border border-slate-200 font-mono text-xs font-bold text-slate-900">
                          {revealedIds[d.id]
                            ? d.delivered_key_snapshot
                            : `${d.delivered_key_snapshot.slice(0, 4)}••••${d.delivered_key_snapshot.slice(-3)}`}
                        </code>
                        <button
                          type="button"
                          onClick={() => toggleReveal(d.id)}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-indigo-600"
                          title={revealedIds[d.id] ? "Hide key" : "Reveal key"}
                        >
                          {revealedIds[d.id] ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(d.id, d.delivered_key_snapshot)}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-indigo-600"
                          title="Copy key"
                        >
                          {copiedId === d.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    )}

                    {d.delivery_type === "digital_download" && (
                      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                        <span className="font-medium text-slate-700">
                          {d.delivered_file_name_snapshot || "Digital Asset"}{" "}
                          {d.delivered_version ? `(v${d.delivered_version})` : ""}
                        </span>
                        {d.delivered_file_path_snapshot && (
                          <a
                            href={`/api/downloads/${d.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                          >
                            <FileDown className="h-3.5 w-3.5" /> Download File
                          </a>
                        )}
                        {d.delivered_url_snapshot && (
                          <a
                            href={d.delivered_url_snapshot}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Access URL
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <span className="text-xs text-slate-400 shrink-0">
                    {d.delivered_at ? new Date(d.delivered_at).toLocaleString() : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Fulfillment Logs */}
        {fulfillmentLogs.length > 0 && (
          <div>
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" /> Fulfillment Audit Trail
            </h4>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {fulfillmentLogs.map((log) => (
                <div
                  key={log.id}
                  className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-start justify-between gap-2"
                >
                  <div>
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded font-bold uppercase text-[10px] mr-2 ${
                        log.status === "succeeded"
                          ? "bg-emerald-100 text-emerald-700"
                          : log.status === "failed"
                            ? "bg-red-100 text-red-700"
                            : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="font-medium text-slate-700">{log.message}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {log.created_at ? new Date(log.created_at).toLocaleTimeString() : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
