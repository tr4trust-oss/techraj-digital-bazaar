import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminDigitalKeysClient } from "@/components/admin/digital/AdminDigitalKeysClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Digital Keys & Gift Cards - Admin Panel",
  description: "Upload and audit unique digital keys and gift card codes",
};

export default function AdminDigitalKeysPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500 text-sm">Loading digital keys...</div>}>
      <AdminDigitalKeysClient />
    </Suspense>
  );
}
