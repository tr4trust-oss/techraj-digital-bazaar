"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  FileDown,
  ExternalLink,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Plus,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  Package,
} from "lucide-react";
import { DigitalImageUploader } from "./DigitalImageUploader";
import { DigitalSchemaBanner } from "./DigitalSchemaBanner";

export function AdminDigitalDownloadsClient() {
  const searchParams = useSearchParams();
  const initialProductId = searchParams.get("productId") || "";

  const [products, setProducts] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [schemaInfo, setSchemaInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  // Create Downloadable Product + Asset Form (Category B)
  const [mode, setMode] = useState<"new_product" | "existing_product">(
    initialProductId ? "existing_product" : "new_product",
  );
  const [productId, setProductId] = useState(initialProductId);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [description, setDescription] = useState("");
  const [featuredImage, setFeaturedImage] = useState("");
  const [existingProductImage, setExistingProductImage] = useState("");
  const [instructions, setInstructions] = useState("");
  const [autoDeliveryEnabled, setAutoDeliveryEnabled] = useState(true);

  const [assetType, setAssetType] = useState<"file" | "external_url">("file");
  const [assetTitle, setAssetTitle] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [uploadedFileMeta, setUploadedFileMeta] = useState<{
    storageBucket: string;
    storagePath: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
  } | null>(null);

  const [replacingAssetId, setReplacingAssetId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, assetRes] = await Promise.all([
        fetch("/api/admin/digital/products"),
        fetch("/api/admin/digital/downloads"),
      ]);
      const prodJson = await prodRes.json();
      const assetJson = await assetRes.json();
      if (prodRes.ok) setProducts(prodJson.products || []);
      if (assetRes.ok) setAssets(assetJson.assets || []);

      if (prodJson?.schemaMissing || assetJson?.schemaMissing) {
        const missing = Array.from(
          new Set([
            ...(prodJson?.missingTables || []),
            ...(assetJson?.missingTables || []),
          ]),
        );
        setSchemaInfo({
          schemaMissing: true,
          missingTables: missing,
          supabaseHost: prodJson?.supabaseHost || assetJson?.supabaseHost,
          schemaMessage: assetJson?.schemaMessage || prodJson?.schemaMessage,
        });
      } else {
        setSchemaInfo(null);
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Failed to load downloads" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (mode === "existing_product" && productId) {
      const found = products.find((p) => p.id === productId);
      setExistingProductImage(found?.featured_image || "");
    }
  }, [mode, productId, products]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, replaceId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploadingFile(true);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/digital/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "File upload failed");

      if (replaceId) {
        const patchRes = await fetch("/api/admin/digital/downloads", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: replaceId,
            updates: {
              storageBucket: json.storageBucket,
              storagePath: json.storagePath,
              fileName: json.fileName,
              fileSize: json.fileSize,
              mimeType: json.mimeType,
            },
          }),
        });
        const patchJson = await patchRes.json();
        if (!patchRes.ok) throw new Error(patchJson.error || "Failed to update asset file");
        setFeedback({
          type: "success",
          text: `Updated "${json.fileName}" (v${patchJson.asset?.version}). Past customer deliveries remain preserved.`,
        });
        setReplacingAssetId(null);
        await loadAll();
      } else {
        setUploadedFileMeta(json);
        if (!assetTitle) setAssetTitle(file.name);
        setFeedback({
          type: "success",
          text: `Uploaded "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) to private storage.`,
        });
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      if (assetType === "file" && !uploadedFileMeta) {
        throw new Error("Please upload a file first.");
      }
      if (assetType === "external_url" && !externalUrl.trim()) {
        throw new Error("Please provide an external course/download URL.");
      }

      let targetProductId = productId;
      if (mode === "new_product") {
        const prodRes = await fetch("/api/admin/digital/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: title,
            price: Number(price),
            originalPrice: originalPrice ? Number(originalPrice) : undefined,
            description,
            featuredImage: featuredImage || undefined,
            variantName: "Digital Download",
            categoryType: "software_download",
            deliveryMode: assetType === "file" ? "file_download" : "external_link",
            autoDeliveryEnabled,
            instructions,
          }),
        });
        const prodJson = await prodRes.json();
        if (!prodRes.ok) throw new Error(prodJson.error || "Failed to create product");
        targetProductId = prodJson.productId;
      }

      if (!targetProductId) {
        throw new Error("Please select or create a product.");
      }

      const assetRes = await fetch("/api/admin/digital/downloads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: targetProductId,
          assetType,
          title: assetTitle.trim() || title.trim() || "Digital Resource",
          featuredImage:
            mode === "existing_product" && existingProductImage
              ? existingProductImage
              : undefined,
          storageBucket: uploadedFileMeta?.storageBucket,
          storagePath: uploadedFileMeta?.storagePath,
          fileName: uploadedFileMeta?.fileName,
          fileSize: uploadedFileMeta?.fileSize,
          mimeType: uploadedFileMeta?.mimeType,
          externalUrl: assetType === "external_url" ? externalUrl.trim() : null,
          instructions: instructions || null,
        }),
      });
      const assetJson = await assetRes.json();
      if (!assetRes.ok) throw new Error(assetJson.error || "Failed to save download asset");

      setFeedback({
        type: "success",
        text: "Downloadable product & digital asset saved successfully!",
      });
      setTitle("");
      setPrice("");
      setOriginalPrice("");
      setDescription("");
      setFeaturedImage("");
      setInstructions("");
      setAssetTitle("");
      setExternalUrl("");
      setUploadedFileMeta(null);
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (asset: any) => {
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/digital/downloads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: asset.id, updates: { is_active: !asset.is_active } }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Update failed");
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-emerald-100 rounded-lg">
              <FileDown className="h-6 w-6 text-emerald-600" />
            </div>
            Digital Software, Courses &amp; Downloads
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Upload private digital files (PDF, ZIP, EXE, APK) or configure protected course access links.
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
        onRetry={loadAll}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-600" /> Add Downloadable Asset
            </h2>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode("new_product")}
                className={`px-2.5 py-1 rounded-md ${
                  mode === "new_product" ? "bg-white shadow text-slate-900" : "text-slate-500"
                }`}
              >
                New Product
              </button>
              <button
                type="button"
                onClick={() => setMode("existing_product")}
                className={`px-2.5 py-1 rounded-md ${
                  mode === "existing_product"
                    ? "bg-white shadow text-slate-900"
                    : "text-slate-500"
                }`}
              >
                Existing
              </button>
            </div>
          </div>

          {mode === "new_product" ? (
            <div className="space-y-3">
              <DigitalImageUploader
                label="Product Cover Image (upload your own)"
                value={featuredImage}
                onChange={setFeaturedImage}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Title *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Complete Next.js Mastery Course"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Price (Rs.) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="799"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Original Price
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    placeholder="1499"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the course, software, or e-book..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Select Product *
                </label>
                <select
                  required
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="">Choose a product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              {productId && (
                <DigitalImageUploader
                  label="Product Cover Image (optional update)"
                  value={existingProductImage}
                  onChange={setExistingProductImage}
                />
              )}
            </div>
          )}

          {/* Delivery Asset Type */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <label className="block text-xs font-semibold text-slate-600">
              Asset Delivery Method
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAssetType("file")}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  assetType === "file"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <Upload className="h-3.5 w-3.5" /> Private File Upload
              </button>
              <button
                type="button"
                onClick={() => setAssetType("external_url")}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  assetType === "external_url"
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5" /> External Access URL
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Asset Title *
              </label>
              <input
                required
                value={assetTitle}
                onChange={(e) => setAssetTitle(e.target.value)}
                placeholder="e.g. Course Portal / Handbook PDF v1.0"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            {assetType === "file" ? (
              <div>
                <label className="block w-full border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-4 text-center cursor-pointer transition-colors">
                  <input
                    type="file"
                    onChange={(e) => handleFileUpload(e)}
                    className="hidden"
                    accept=".pdf,.zip,.rar,.7z,.exe,.msi,.apk,.dmg,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp"
                  />
                  {uploadingFile ? (
                    <span className="text-xs font-semibold text-emerald-600 flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Uploading to private bucket...
                    </span>
                  ) : uploadedFileMeta ? (
                    <div className="text-xs text-emerald-700 font-semibold">
                      Uploaded: {uploadedFileMeta.fileName} (
                      {Math.max(1, Math.round(uploadedFileMeta.fileSize / 1024))} KB)
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">
                      Click to upload PDF, ZIP, RAR, EXE, APK, DMG (max 50MB)
                    </div>
                  )}
                </label>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  External Access / Course URL *
                </label>
                <input
                  required
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://courses.techrajshop.com/access/..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Delivery Instructions (optional)
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Instructions included in customer email & dashboard..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            {mode === "new_product" && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoDeliveryEnabled}
                  onChange={(e) => setAutoDeliveryEnabled(e.target.checked)}
                />
                Enable Instant Auto-Delivery on Paid Orders
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingFile}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Downloadable Asset
          </button>
        </form>

        {/* Assets Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Downloadable Assets ({assets.length})</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Asset</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1 text-emerald-600" />
                      Loading assets...
                    </td>
                  </tr>
                ) : assets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      No downloadable assets configured yet.
                    </td>
                  </tr>
                ) : (
                  assets.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{a.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {a.asset_type === "file"
                            ? `Private File: ${a.file_name || "file"}`
                            : `External Link: ${a.external_url}`}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {a.product?.featured_image ? (
                            <img
                              src={a.product.featured_image}
                              alt={a.product.name}
                              className="h-8 w-8 rounded-md object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="h-8 w-8 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                              <Package className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                          )}
                          <div>
                            <div className="font-medium text-slate-800">
                              {a.product?.name || "Product"}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {a.variant?.variant_name || "All variants"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">
                          v{a.version ?? 1}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleToggleActive(a)}
                          className="inline-flex items-center gap-1 font-semibold"
                        >
                          {a.is_active ? (
                            <span className="text-emerald-600 flex items-center gap-1">
                              <ToggleRight className="h-4 w-4" /> Active
                            </span>
                          ) : (
                            <span className="text-slate-400 flex items-center gap-1">
                              <ToggleLeft className="h-4 w-4" /> Disabled
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {replacingAssetId === a.id ? (
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer">
                            <RefreshCw className="h-3 w-3" /> Choose File
                            <input
                              type="file"
                              onChange={(e) => handleFileUpload(e, a.id)}
                              className="hidden"
                            />
                          </label>
                        ) : (
                          a.asset_type === "file" && (
                            <button
                              onClick={() => setReplacingAssetId(a.id)}
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                            >
                              Replace File
                            </button>
                          )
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
