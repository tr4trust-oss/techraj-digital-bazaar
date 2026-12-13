"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  KeyRound,
  Upload,
  Search,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Plus,
  Lock,
} from "lucide-react";
import { DigitalSchemaBanner } from "./DigitalSchemaBanner";

export function AdminDigitalKeysClient() {
  const searchParams = useSearchParams();
  const initialProductId = searchParams.get("productId") || "";

  const [products, setProducts] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "available" | "reserved" | "sold">(
    "all",
  );
  const [search, setSearch] = useState("");
  const [keys, setKeys] = useState<any[]>([]);
  const [counts, setCounts] = useState({ all: 0, available: 0, reserved: 0, sold: 0 });
  const [schemaInfo, setSchemaInfo] = useState<any>(null);

  const [keysText, setKeysText] = useState("");
  const [batchNotes, setBatchNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const loadProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/digital/products");
      const json = await res.json();
      if (json?.schemaMissing) {
        setSchemaInfo(json);
      }
      if (res.ok && Array.isArray(json.products)) {
        const sorted = [...json.products].sort((a, b) => {
          const aKey = a.digital_product?.category_type === "gift_card_key" ? 0 : 1;
          const bKey = b.digital_product?.category_type === "gift_card_key" ? 0 : 1;
          return aKey - bKey;
        });
        setProducts(sorted);
        if (!selectedProductId && sorted.length > 0) {
          const defaultProd =
            sorted.find((p) => p.digital_product?.delivery_mode === "key_inventory") || sorted[0];
          setSelectedProductId(defaultProd.id);
          if (defaultProd.variants?.[0]?.id) {
            setSelectedVariantId(defaultProd.variants[0].id);
          }
        }
      }
    } catch {
      // handled in key fetch
    }
  }, [selectedProductId]);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedProductId) params.set("productId", selectedProductId);
      if (selectedVariantId) params.set("variantId", selectedVariantId);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/admin/digital/keys?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to fetch keys");
      if (json.schemaMissing) {
        setSchemaInfo(json);
      } else {
        setSchemaInfo(null);
      }
      setKeys(json.keys || []);
      setCounts(json.counts || { all: 0, available: 0, reserved: 0, sold: 0 });
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }, [selectedProductId, selectedVariantId, statusFilter, search]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const activeProduct = products.find((p) => p.id === selectedProductId);
  const activeVariants = activeProduct?.variants || [];

  const handleProductChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find((p) => p.id === prodId);
    setSelectedVariantId(prod?.variants?.[0]?.id || "");
  };

  const handleCsvFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setKeysText((prev) => (prev.trim() ? `${prev.trim()}\n${content.trim()}` : content.trim()));
      setFeedback({
        type: "success",
        text: `Loaded keys from "${file.name}". Review and click Upload Keys to Inventory.`,
      });
    };
    reader.readAsText(file);
  };

  const handleUploadKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) {
      setFeedback({ type: "error", text: "Select a product first." });
      return;
    }
    setUploading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/digital/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId,
          variantId: selectedVariantId || null,
          keysText,
          notes: batchNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");

      const msg =
        json.duplicateCount > 0
          ? `Added ${json.addedCount} unique key(s). Skipped ${json.duplicateCount} duplicate(s).`
          : `Added ${json.addedCount} unique key(s) to inventory.`;
      setFeedback({ type: "success", text: msg });
      setKeysText("");
      await Promise.all([loadKeys(), loadProducts()]);
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteUnusedKey = async (keyId: string) => {
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/digital/keys?id=${encodeURIComponent(keyId)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete key");
      setFeedback({ type: "success", text: "Unused key removed from inventory." });
      await Promise.all([loadKeys(), loadProducts()]);
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const maskKey = (val: string) => {
    if (val.length <= 8) return "••••••••";
    return `${val.slice(0, 4)}••••••${val.slice(-4)}`;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <KeyRound className="h-6 w-6 text-indigo-600" />
            </div>
            Digital Keys &amp; Gift Card Inventory
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Add unique activation keys/redeem codes via single input, bulk paste, or CSV/TXT upload.
          </p>
        </div>
        <Link
          href="/admin/digital"
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 self-start"
        >
          ← Digital Overview
        </Link>
      </div>

      <DigitalSchemaBanner
        schemaMissing={schemaInfo?.schemaMissing}
        missingTables={schemaInfo?.missingTables}
        supabaseHost={schemaInfo?.supabaseHost}
        schemaMessage={schemaInfo?.schemaMessage}
        onRetry={() => Promise.all([loadProducts(), loadKeys()])}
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

      {/* Product Selector & Bulk Key Upload */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleUploadKeys}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-indigo-600" /> Add Digital Keys
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Product
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
            >
              <option value="">All Digital Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.keyStats?.available ?? 0} avail)
                </option>
              ))}
            </select>
          </div>

          {activeProduct?.featured_image && (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <img
                src={activeProduct.featured_image}
                alt={activeProduct.name}
                className="h-10 w-10 rounded-lg object-cover border border-slate-200"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">{activeProduct.name}</p>
                <p className="text-[11px] text-slate-500">
                  {activeProduct.keyStats?.available ?? 0} key(s) available
                </p>
              </div>
            </div>
          )}

          {activeVariants.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Variant / Denomination
              </label>
              <select
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              >
                <option value="">Any Variant (Product-wide pool)</option>
                {activeVariants.map((v: any) => (
                  <option key={v.id} value={v.id}>
                    {v.variant_name} (Rs. {v.price})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-600">
                Paste Keys (one per line or CSV `key,note`)
              </label>
              <label className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Import .CSV/.TXT
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvFileImport}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={6}
              value={keysText}
              onChange={(e) => setKeysText(e.target.value)}
              placeholder={"PSN10-XXXX-YYYY-1001\nPSN10-XXXX-YYYY-1002\nPSN10-XXXX-YYYY-1003"}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Batch Notes (optional)
            </label>
            <input
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="Supplier batch #12"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={uploading || !selectedProductId || !keysText.trim()}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
            Upload Unique Keys to Inventory
          </button>
        </form>

        {/* Right Column: Inventory Table & Audit */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
            {/* Counts & Filter Tabs */}
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: `All (${counts.all})` },
                  { id: "available", label: `Available (${counts.available})` },
                  { id: "reserved", label: `Reserved (${counts.reserved})` },
                  { id: "sold", label: `Sold (${counts.sold})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    statusFilter === tab.id
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search key, order number, or buyer email..."
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Key / Code</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Buyer / Order Audit</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1 text-indigo-600" />
                      Loading key inventory...
                    </td>
                  </tr>
                ) : keys.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      No digital keys found for this filter.
                    </td>
                  </tr>
                ) : (
                  keys.map((k) => (
                    <tr key={k.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <code className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded">
                            {revealedIds[k.id] ? k.key_value : maskKey(k.key_value)}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((p) => ({ ...p, [k.id]: !p[k.id] }))
                            }
                            className="p-1 text-slate-400 hover:text-indigo-600"
                            title={revealedIds[k.id] ? "Hide" : "Reveal"}
                          >
                            {revealedIds[k.id] ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">
                          {k.product?.name || "Product"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {k.variant?.variant_name || "All variants"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            k.status === "available"
                              ? "bg-emerald-100 text-emerald-700"
                              : k.status === "reserved"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {k.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {k.order ? (
                          <div>
                            <Link
                              href={`/admin/orders/${k.order.id}`}
                              className="font-mono font-bold text-indigo-600 hover:underline"
                            >
                              #{k.order.order_number}
                            </Link>
                            {k.customer?.email && (
                              <div className="text-[11px] text-slate-500">
                                {k.customer.full_name || k.customer.email} ({k.customer.email})
                              </div>
                            )}
                            {k.sold_at && (
                              <div className="text-[10px] text-slate-400">
                                {new Date(k.sold_at).toLocaleString()}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {k.status === "available" ? (
                          <button
                            onClick={() => handleDeleteUnusedKey(k.id)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                            title="Delete unused key"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] text-slate-400"
                            title="Sold/reserved keys are locked for audit safety"
                          >
                            <Lock className="h-3.5 w-3.5" /> Locked
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
