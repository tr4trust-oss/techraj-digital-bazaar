import type { Metadata } from "next";
import { CustomerDigitalKeysClient } from "@/components/dashboard/CustomerDigitalKeysClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Digital Keys & Gift Cards",
  description: "View and copy your purchased digital gift card codes and activation keys",
};

export default function DashboardDigitalKeysPage() {
  return <CustomerDigitalKeysClient />;
}
