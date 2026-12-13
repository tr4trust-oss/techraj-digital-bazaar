"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Activity,
  Mail,
  KeyRound,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { DigitalSchemaBanner } from "./DigitalSchemaBanner";

export function AdminDigitalLogsClient() {
  const [tab, setTab] = useState<"deliveries" | "fulfillment" | "emails">("deliveries");
  const [data, setData] = useState<{
    deliveries: any[];
    fulfillmentLogs: any[];
    emailLogs: any[];
    schemaMissing?: boolean;
    missingTables?: string[];
    supabaseHost?: string;
    schemaMessage?: string;
  }>({ deliveries: [], fulfillmentLogs: [], emailLogs: [] });
  const [loading, setLoading] = useState(true);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/digital/logs");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load logs");
      setData({
        deliveries: json.deliveries || [],
        fulfillmentLogs: json.fulfillmentLogs || [],
        emailLogs: json.emailLogs || [],
        schemaMissing: json.schemaMissing,
        missingTables: json.missingTables,
        supabaseHost: json.supabaseHost,
        schemaMessage: json.schemaMessage,
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleRetryEmail = async (orderId: string) => {
    setRetryingOrderId(orderId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/retry-fulfillment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retryEmailOnly: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Email retry failed");
      setFeedback({ type: "success", text: "Delivery email resent!" });
      await loadLogs();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setRetryingOrderId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <Activity className="h-6 w-6 text-indigo-600" />
            </div>
            Digital Delivery &amp; Email Logs
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Audit delivered items, atomic fulfillment attempts, and transactional email status.
          </p>
        </div>
        <button
          onClick={loadLogs}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 self-start"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <DigitalSchemaBanner
        schemaMissing={data.schemaMissing}
        missingTables={data.missingTables}
        supabaseHost={data.supabaseHost}
        schemaMessage={data.schemaMessage}
        onRetry={loadLogs}
      />

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-red-50 border-red-200 text-red-700"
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

      <div className="flex gap-2">
        {[
          { id: "deliveries", label: `Deliveries (${data.deliveries.length})`, icon: KeyRound },
          {
            id: "fulfillment",
            label: `Fulfillment Logs (${data.fulfillmentLogs.length})`,
            icon: Activity,
          },
          { id: "emails", label: `Email Logs (${data.emailLogs.length})`, icon: Mail },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
              tab === t.id
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
            Loading logs...
          </div>
        ) : tab === "deliveries" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Delivery Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Delivered At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.deliveries.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${d.order_id}`}
                        className="font-mono font-bold text-indigo-600 hover:underline"
                      >
                        #{d.order?.order_number || d.order_id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">
                        {d.customer?.full_name || "Customer"}
                      </div>
                      <div className="text-[11px] text-slate-500">{d.customer?.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{d.product?.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {d.variant?.variant_name}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold uppercase ${
                          d.delivery_type === "digital_key"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {d.delivery_type === "digital_key"
                          ? "Unique Key"
                          : d.delivered_file_name_snapshot || "Download"}
                      </span>
                    </td>
                    <td className="px-4 py-3 uppercase font-bold text-emerald-600">
                      {d.status}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {d.delivered_at ? new Date(d.delivered_at).toLocaleString() : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === "fulfillment" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Trigger</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.fulfillmentLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${l.order_id}`}
                        className="font-mono font-bold text-indigo-600 hover:underline"
                      >
                        #{l.order?.order_number || l.order_id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{l.trigger_source}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold uppercase ${
                          l.status === "succeeded"
                            ? "bg-emerald-100 text-emerald-700"
                            : l.status === "failed"
                              ? "bg-red-100 text-red-700"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{l.message}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {l.created_at ? new Date(l.created_at).toLocaleString() : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3 text-right">Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.emailLogs.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${e.order_id}`}
                        className="font-mono font-bold text-indigo-600 hover:underline"
                      >
                        #{e.order?.order_number || e.order_id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{e.recipient_email}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{e.email_type}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold uppercase ${
                          e.status === "sent"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {e.status}
                      </span>
                      {e.last_error && (
                        <div className="text-[11px] text-red-600 mt-0.5">{e.last_error}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">{e.attempts}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleRetryEmail(e.order_id)}
                        disabled={retryingOrderId === e.order_id}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 disabled:opacity-50"
                      >
                        {retryingOrderId === e.order_id ? "Sending..." : "Resend"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
