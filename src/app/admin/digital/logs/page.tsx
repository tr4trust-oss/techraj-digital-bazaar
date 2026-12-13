import type { Metadata } from "next";
import { AdminDigitalLogsClient } from "@/components/admin/digital/AdminDigitalLogsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Digital Delivery Logs - Admin Panel",
  description: "Audit digital deliveries, fulfillment logs, and transactional email status",
};

export default function AdminDigitalLogsPage() {
  return <AdminDigitalLogsClient />;
}
