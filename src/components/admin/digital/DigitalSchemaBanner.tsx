"use client";

import { useState } from "react";
import { AlertTriangle, Copy, Check, RefreshCw, Database } from "lucide-react";

interface DigitalSchemaBannerProps {
  schemaMissing?: boolean;
  missingTables?: string[];
  supabaseHost?: string;
  schemaMessage?: string;
  onRetry?: () => void;
}

export function DigitalSchemaBanner({
  schemaMissing,
  missingTables = [],
  supabaseHost,
  schemaMessage,
  onRetry,
}: DigitalSchemaBannerProps) {
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  if (!schemaMissing) return null;

  const handleCopySql = async () => {
    setCopying(true);
    setCopyError("");
    try {
      const res = await fetch("/api/admin/digital/schema-sql");
      const json = await res.json();
      if (!res.ok || !json.sql) {
        throw new Error(json.error || "Could not load migration SQL");
      }
      await navigator.clipboard.writeText(json.sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err: any) {
      setCopyError(
        err?.message || "Copy failed. Open database/migrations/011_digital_delivery_system.sql manually.",
      );
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 text-amber-950 space-y-3 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-amber-100 rounded-xl shrink-0">
          <Database className="h-5 w-5 text-amber-700" />
        </div>
        <div className="flex-1 space-y-1">
          <h3 className="font-bold text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Database Setup or Schema Reload Needed
          </h3>
          <p className="text-xs text-amber-900 leading-relaxed">
            {schemaMessage ||
              "Digital product tables were not found in Supabase's API schema cache."}
          </p>
          {supabaseHost && (
            <p className="text-xs font-mono text-amber-800 bg-amber-100/80 inline-block px-2.5 py-1 rounded-lg">
              Connected Supabase project: {supabaseHost}
            </p>
          )}
          {missingTables.length > 0 && (
            <p className="text-[11px] text-amber-800">
              Missing / uncached tables:{" "}
              <span className="font-mono font-semibold">{missingTables.join(", ")}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pl-11">
        <button
          type="button"
          onClick={handleCopySql}
          disabled={copying}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied Migration 011 SQL!" : copying ? "Loading SQL..." : "Copy Migration 011 SQL"}
        </button>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-semibold transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Re-check Database
          </button>
        )}

        <span className="text-[11px] text-amber-800">
          Paste in Supabase SQL Editor on <strong>{supabaseHost || "your project"}</strong>, click{" "}
          <strong>Run and enable RLS</strong>, then click Re-check.
        </span>
      </div>

      {copyError && <p className="text-xs text-red-700 pl-11">{copyError}</p>}
    </div>
  );
}
