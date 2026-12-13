"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { FileDown, ExternalLink, Loader2, BookOpen } from "lucide-react";

export function CustomerDownloadsClient() {
  const [downloads, setDownloads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/dashboard/digital-assets");
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load digital downloads");
        if (active) setDownloads(json.downloads || []);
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-12 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <FileDown className="h-6 w-6 text-emerald-600" />
            My Digital Downloads &amp; Courses
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Securely download your purchased software, e-books, PDF guides, and access online courses.
          </p>
        </div>
        <Link
          href="/products"
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold self-start"
        >
          Browse Downloads
        </Link>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-emerald-600" />
          Loading your digital library...
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-700 text-sm">
          {error}
        </div>
      ) : downloads.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <BookOpen className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900">No Digital Downloads Yet</h3>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Purchased courses, software files, and e-books will appear here after payment confirmation.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
          >
            Explore Courses &amp; Software
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {downloads.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {item.product?.name || "Digital Download"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {item.delivered_file_name_snapshot || item.variant?.variant_name || "Resource"}
                      {item.delivered_version ? ` • v${item.delivered_version}` : ""}
                      {item.delivered_file_size_snapshot
                        ? ` • ${Math.max(1, Math.round(item.delivered_file_size_snapshot / 1024))} KB`
                        : ""}
                    </p>
                  </div>
                  {item.order && (
                    <Link
                      href={`/dashboard/orders/${item.order.id}`}
                      className="text-xs font-mono font-bold text-indigo-600 hover:underline shrink-0"
                    >
                      #{item.order.order_number}
                    </Link>
                  )}
                </div>

                {item.instructions_snapshot && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                    <span className="font-semibold text-slate-700">Access Info: </span>
                    {item.instructions_snapshot}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                {item.downloadUrl && (
                  <a
                    href={item.downloadUrl}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <FileDown className="h-4 w-4" /> Download File
                  </a>
                )}
                {item.delivered_url_snapshot && (
                  <a
                    href={item.delivered_url_snapshot}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    <ExternalLink className="h-4 w-4" /> Open Access Link
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
