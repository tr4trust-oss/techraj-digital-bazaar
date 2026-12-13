"use client";

import { useRef, useState } from "react";
import { Upload, XCircle, Loader2, Image as ImageIcon, Link2 } from "lucide-react";
import { useSupabaseUpload } from "@/hooks/useSupabaseUpload";

interface DigitalImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
}

export function DigitalImageUploader({
  value,
  onChange,
  label = "Product Image",
}: DigitalImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadInProgressRef = useRef(false);
  const [uploadError, setUploadError] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);

  const { upload, progress, isUploading } = useSupabaseUpload({
    bucket: "products",
    endpoint: "/api/admin/upload",
    onSuccess: (publicUrl) => {
      uploadInProgressRef.current = false;
      setUploadError("");
      onChange(publicUrl);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    onError: (err) => {
      uploadInProgressRef.current = false;
      setUploadError(err.message || "Failed to upload image.");
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadInProgressRef.current || isUploading) return;

    setUploadError("");
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image must be smaller than 5 MB.");
      e.target.value = "";
      return;
    }
    if (!file.type.startsWith("image/")) {
      setUploadError("Please select a valid JPG, PNG, WebP, or GIF image.");
      e.target.value = "";
      return;
    }

    uploadInProgressRef.current = true;
    const ext = file.name.split(".").pop() || "jpg";
    const filePath = `product-images/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    try {
      await upload(file, filePath);
    } finally {
      uploadInProgressRef.current = false;
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-slate-600">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setShowUrlInput((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <Link2 className="h-3 w-3" />
          {showUrlInput ? "Hide URL input" : "Or paste image URL"}
        </button>
      </div>

      <div className="flex items-center gap-4 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
        {value ? (
          <div className="relative shrink-0">
            <img
              src={value}
              alt="Digital product preview"
              className="h-20 w-20 rounded-xl object-cover border border-slate-200 bg-white"
            />
            <button
              type="button"
              onClick={() => onChange("")}
              title="Remove image"
              className="absolute -top-2 -right-2 p-1 rounded-full bg-red-500 text-white hover:bg-red-600 shadow"
            >
              <XCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="h-20 w-20 shrink-0 rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-white flex flex-col items-center justify-center text-slate-400 hover:text-indigo-600 transition-colors"
          >
            {isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            ) : (
              <ImageIcon className="h-5 w-5" />
            )}
            <span className="text-[10px] font-medium mt-1">
              {isUploading ? `${progress}%` : "No image"}
            </span>
          </button>
        )}

        <div className="flex-1 min-w-0 space-y-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {isUploading
                ? `Uploading ${progress}%`
                : value
                  ? "Replace Product Image"
                  : "Upload Product Image"}
            </button>
          </div>

          <p className="text-[11px] text-slate-500">
            JPG, PNG, WebP or GIF up to 5 MB. Shown in storefront &amp; cart.
          </p>
          {uploadError && <p className="text-xs text-red-600 font-medium">{uploadError}</p>}
        </div>
      </div>

      {showUrlInput && (
        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... or /assets/..."
          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
        />
      )}
    </div>
  );
}
