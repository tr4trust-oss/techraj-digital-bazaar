"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { KeyRound, Copy, CheckCircle2, Loader2, ExternalLink } from "lucide-react";

export function CustomerDigitalKeysClient() {
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/dashboard/digital-assets");
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load digital keys");
        if (active) setKeys(json.keys || []);
      } catch (err: any) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-12 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <KeyRound className="h-6 w-6 text-indigo-600" />
            My Digital Keys &amp; Gift Cards
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            All delivered gift card codes, game keys, and software licenses from completed orders.
          </p>
        </div>
        <Link
          href="/products"
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold self-start"
        >
          Browse Gift Cards
        </Link>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
          Loading your digital keys...
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-700 text-sm">
          {error}
        </div>
      ) : keys.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <KeyRound className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900">No Digital Keys Yet</h3>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Purchased gift cards and activation keys will appear here as soon as payment is confirmed.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
          >
            Shop Digital Keys
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {keys.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">
                    {item.product?.name || "Digital Key"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {item.variant?.variant_name || "Standard"} •{" "}
                    {item.delivered_at
                      ? new Date(item.delivered_at).toLocaleDateString()
                      : ""}
                  </p>
                </div>
                {item.order && (
                  <Link
                    href={`/dashboard/orders/${item.order.id}`}
                    className="inline-flex items-center gap-1 text-xs font-mono font-bold text-indigo-600 hover:underline"
                  >
                    #{item.order.order_number} <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <code className="font-mono font-bold text-emerald-950 text-sm break-all select-all">
                  {item.delivered_key_snapshot}
                </code>
                <button
                  onClick={() => handleCopy(item.id, item.delivered_key_snapshot)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                >
                  {copiedId === item.id ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>

              {item.instructions_snapshot && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                  <span className="font-semibold text-slate-700">Redeem: </span>
                  {item.instructions_snapshot}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
