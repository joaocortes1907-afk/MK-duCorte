import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-auth";
import { MyAppointmentsClient } from "@/components/public/MyAppointmentsClient";

export const dynamic = "force-dynamic";

export default async function MyAppointmentsPage() {
  const [settings, clientSession] = await Promise.all([
    prisma.shopSettings.findUnique({ where: { id: "default" } }),
    getClientSession(),
  ]);

  return (
    <MyAppointmentsClient
      shopPhone={settings?.phone ?? "5563984285282"}
      loggedClientName={clientSession?.name ?? null}
    />
  );
}
