import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminDigitalDownloadsClient } from "@/components/admin/digital/AdminDigitalDownloadsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Digital Software & Downloads - Admin Panel",
  description: "Manage downloadable files, e-books, software, and course access links",
};

export default function AdminDigitalDownloadsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500 text-sm">Loading downloads...</div>}>
      <AdminDigitalDownloadsClient />
    </Suspense>
  );
}
