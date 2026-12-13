import type { Metadata } from "next";
import { CustomerDownloadsClient } from "@/components/dashboard/CustomerDownloadsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Downloads & Courses",
  description: "Access your purchased digital software, PDFs, e-books, and online courses",
};

export default function DashboardDownloadsPage() {
  return <CustomerDownloadsClient />;
}
