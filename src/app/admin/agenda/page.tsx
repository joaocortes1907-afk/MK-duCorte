import { toShopDateString } from "@/lib/timezone";
import { AgendaClient } from "@/components/admin/AgendaClient";

export const dynamic = "force-dynamic";

export default function AdminAgendaPage() {
  return <AgendaClient initialDate={toShopDateString(new Date())} />;
}
