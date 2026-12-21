"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  BarChart3,
  Scissors,
  Clock,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";

const NAV_ITEMS = [
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/admin/financeiro", label: "Financeiro", icon: BarChart3 },
  { href: "/admin/servicos", label: "Serviços", icon: Scissors },
  { href: "/admin/horarios", label: "Horários", icon: Clock },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="relative min-h-screen bg-[#070708] text-zinc-100 flex flex-col lg:flex-row">
      {/* Fixed Subtle Brand Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden lg:left-64"
      >
        <img
          src="/logo-mk.jpg"
          alt=""
          className="h-[340px] w-[340px] select-none object-contain opacity-[0.07] mix-blend-lighten blur-[0.4px] sm:h-[460px] sm:w-[460px]"
        />
      </div>

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:z-20 border-r border-[#242428] bg-[#111113]">
        <div className="p-5 border-b border-[#242428]">
          <BrandMark size="sm" subtitle="Gestão da Barbearia" />
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-[#FAFAFA] text-[#09090B]"
                    : "text-zinc-400 hover:bg-[#18181B] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#242428] space-y-1.5">
          <Link
            href="/"
            target="_blank"
            className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-400 hover:bg-[#18181B] hover:text-white transition"
          >
            <ExternalLink className="h-4 w-4 text-zinc-400" />
            <span>Ver página pública</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10 transition"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair do painel</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#242428] bg-[#111113]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <BrandMark size="sm" subtitle="Painel Admin" />
        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            title="Ver página pública"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-zinc-300 hover:border-[#3A3A42] hover:text-white"
          >
            <ExternalLink className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sair"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-[#EF4444] hover:border-[#EF4444]/40"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</div>
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#242428] bg-[#111113]/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                  active ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-10 rounded-full bg-white" />
                )}
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
