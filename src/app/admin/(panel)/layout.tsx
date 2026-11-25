import type { ReactNode } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

export const dynamic = "force-dynamic";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
