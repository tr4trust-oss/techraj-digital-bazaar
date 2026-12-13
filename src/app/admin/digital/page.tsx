import type { Metadata } from "next";
import { AdminDigitalOverviewClient } from "@/components/admin/digital/AdminDigitalOverviewClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Digital Products & Auto-Delivery - Admin Panel",
  description: "Overview of digital gift cards, keys, downloads, and fulfillment health",
};

export default function AdminDigitalPage() {
  return <AdminDigitalOverviewClient />;
}
