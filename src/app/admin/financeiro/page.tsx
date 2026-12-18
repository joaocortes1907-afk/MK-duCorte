import { toShopDateString } from "@/lib/timezone";
import { FinanceClient } from "@/components/admin/FinanceClient";

export const dynamic = "force-dynamic";

export default function AdminFinancePage() {
  return <FinanceClient initialDate={toShopDateString(new Date())} />;
}
