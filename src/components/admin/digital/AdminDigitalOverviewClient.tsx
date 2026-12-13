"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  KeyRound,
  FileDown,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Package,
  Plus,
  Loader2,
  ToggleLeft,
  ToggleRight,
  TrendingUp,
} from "lucide-react";

export function AdminDigitalOverviewClient() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  // Quick-create Key/Gift Card product state
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    price: "",
    originalPrice: "",
    variantName: "Standard Key / Code",
    categoryType: "gift_card_key",
    deliveryMode: "key_inventory",
    lowStockThreshold: "3",
    instructions: "",
    description: "",
    autoDeliveryEnabled: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/digital/products");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load digital overview");
      setData(json);
    } catch (err: any) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleAutoDelivery = async (productId: string, currentVal: boolean) => {
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/digital/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          updates: { auto_delivery_enabled: !currentVal },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update setting");
      setFeedback({
        type: "success",
        text: `Auto-delivery ${!currentVal ? "enabled" : "disabled"} for product.`,
      });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/digital/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          price: Number(form.price),
          originalPrice: form.originalPrice ? Number(form.originalPrice) : undefined,
          variantName: form.variantName,
          categoryType: form.categoryType,
          deliveryMode: form.deliveryMode,
          lowStockThreshold: Number(form.lowStockThreshold || 3),
          instructions: form.instructions,
          description: form.description,
          autoDeliveryEnabled: form.autoDeliveryEnabled,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create digital product");
      setFeedback({
        type: "success",
        text: "Digital product created! You can now add keys or download assets.",
      });
      setForm({
        name: "",
        price: "",
        originalPrice: "",
        variantName: "Standard Key / Code",
        categoryType: "gift_card_key",
        deliveryMode: "key_inventory",
        lowStockThreshold: "3",
        instructions: "",
        description: "",
        autoDeliveryEnabled: true,
      });
      setShowCreate(false);
      await loadData();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setCreating(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading digital delivery system...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-red-700">
        {error}
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const digitalProducts = data?.digitalProducts || [];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <Sparkles className="h-6 w-6 text-indigo-600" />
            </div>
            Digital Products &amp; Auto-Delivery
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Manage gift card key inventories, downloadable software/courses, and delivery logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" /> New Digital Product
          </button>
          <Link
            href="/admin/digital/keys"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
          >
            <KeyRound className="h-4 w-4 text-indigo-600" /> Manage Keys
          </Link>
          <Link
            href="/admin/digital/downloads"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
          >
            <FileDown className="h-4 w-4 text-emerald-600" /> Manage Downloads
          </Link>
        </div>
      </div>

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

      {/* Quick Create Digital Product Drawer */}
      {showCreate && (
        <form
          onSubmit={handleCreateProduct}
          className="bg-white rounded-2xl border border-indigo-200 shadow-sm p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-bold text-slate-900">Create Digital Product</h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Product Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Apple Gift Card $10 (US)"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Category Type *
              </label>
              <select
                value={form.categoryType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    categoryType: e.target.value,
                    deliveryMode:
                      e.target.value === "software_download"
                        ? "file_download"
                        : "key_inventory",
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              >
                <option value="gift_card_key">
                  Category A: Digital Gift Cards &amp; Keys
                </option>
                <option value="software_download">
                  Category B: Digital Software, Courses &amp; Downloads
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Delivery Mode *
              </label>
              <select
                value={form.deliveryMode}
                onChange={(e) => setForm({ ...form, deliveryMode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              >
                <option value="key_inventory">Unique Key Inventory</option>
                <option value="file_download">Private File Download</option>
                <option value="external_link">External Course / Access Link</option>
                <option value="hybrid">Hybrid (Key + Download)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Selling Price (Rs.) *
              </label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="1450"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Variant Label
              </label>
              <input
                value={form.variantName}
                onChange={(e) => setForm({ ...form, variantName: e.target.value })}
                placeholder="$10 US Code"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Low Stock Alert Threshold
              </label>
              <input
                type="number"
                min="0"
                value={form.lowStockThreshold}
                onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Product description shown to customers..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Redemption / Access Instructions
              </label>
              <textarea
                rows={2}
                value={form.instructions}
                onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                placeholder="Shown on order page & delivery email..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.autoDeliveryEnabled}
                onChange={(e) =>
                  setForm({ ...form, autoDeliveryEnabled: e.target.checked })
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              Enable Instant Auto-Delivery on Paid Orders
            </label>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Digital Product
            </button>
          </div>
        </form>
      )}

      {/* Analytics KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Digital Products
            </span>
            <Package className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {metrics.totalDigitalProducts ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.outOfStockCount ?? 0} out of stock
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Key Inventory
            </span>
            <KeyRound className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {metrics.availableKeys ?? 0} <span className="text-sm font-normal text-slate-500">avail</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.soldKeys ?? 0} sold • {metrics.reservedKeys ?? 0} reserved
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Digital Sales
            </span>
            <TrendingUp className="h-5 w-5 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            Rs. {(metrics.totalDigitalSales ?? 0).toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.successfulDeliveries ?? 0} delivered items
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Delivery Health
            </span>
            <Activity className="h-5 w-5 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {metrics.failedDeliveries ?? 0}{" "}
            <span className="text-sm font-normal text-slate-500">failed</span>
          </p>
          <Link
            href="/admin/digital/logs"
            className="text-xs text-indigo-600 font-semibold hover:underline mt-1 inline-block"
          >
            View delivery logs →
          </Link>
        </div>
      </div>

      {/* Low Stock Alerts */}
      {Array.isArray(metrics.lowStockAlerts) && metrics.lowStockAlerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-amber-800 font-bold text-sm mb-2">
            <AlertTriangle className="h-4 w-4" /> Low Stock &amp; Out-of-Stock Key Alerts
          </div>
          <div className="flex flex-wrap gap-2">
            {metrics.lowStockAlerts.map((alert: any) => (
              <Link
                key={alert.id}
                href={`/admin/digital/keys?productId=${alert.id}`}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  alert.isOutOfStock
                    ? "bg-red-100 text-red-800 border-red-200 hover:bg-red-200"
                    : "bg-white text-amber-900 border-amber-200 hover:bg-amber-100"
                }`}
              >
                {alert.name}: {alert.available} keys left (threshold {alert.threshold})
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Digital Products Directory */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h2 className="font-bold text-slate-900">Configured Digital Products</h2>
          <span className="text-xs text-slate-500">{digitalProducts.length} products</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3.5">Product</th>
                <th className="px-6 py-3.5">Category Type</th>
                <th className="px-6 py-3.5">Delivery Mode</th>
                <th className="px-6 py-3.5">Inventory / Assets</th>
                <th className="px-6 py-3.5">Auto-Delivery</th>
                <th className="px-6 py-3.5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {digitalProducts.map((p: any) => {
                const dp = p.digital_product;
                const usesKeys =
                  dp?.delivery_mode === "key_inventory" || dp?.delivery_mode === "hybrid";
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.category?.name || "Digital"}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          dp?.category_type === "gift_card_key"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {dp?.category_type === "gift_card_key"
                          ? "Gift Cards & Keys"
                          : "Software, Courses & Downloads"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono text-slate-700">
                      {dp?.delivery_mode}
                    </td>
                    <td className="px-6 py-4">
                      {usesKeys ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              p.isOutOfStock
                                ? "bg-red-100 text-red-700"
                                : p.isLowStock
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {p.keyStats.available} avail
                          </span>
                          <span className="text-slate-500">{p.keyStats.sold} sold</span>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-slate-700">
                          {p.activeAssetsCount} active download(s)
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() =>
                          handleToggleAutoDelivery(p.id, Boolean(dp?.auto_delivery_enabled))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold"
                      >
                        {dp?.auto_delivery_enabled ? (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <ToggleRight className="h-5 w-5" /> Enabled
                          </span>
                        ) : (
                          <span className="text-slate-400 flex items-center gap-1">
                            <ToggleLeft className="h-5 w-5" /> Manual
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {usesKeys && (
                        <Link
                          href={`/admin/digital/keys?productId=${p.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Keys
                        </Link>
                      )}
                      {(dp?.delivery_mode === "file_download" ||
                        dp?.delivery_mode === "external_link" ||
                        dp?.delivery_mode === "hybrid") && (
                        <Link
                          href={`/admin/digital/downloads?productId=${p.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                        >
                          <FileDown className="h-3.5 w-3.5" /> Files
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
