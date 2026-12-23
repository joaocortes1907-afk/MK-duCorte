"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Users,
  BarChart3,
  Scissors,
  Clock,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";

const NAV_ITEMS = [
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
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
    <div className="mk-app relative z-10 min-h-screen bg-transparent text-zinc-100 flex flex-col lg:flex-row">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:z-20 border-r border-white/10 bg-black/85 backdrop-blur-md">
        <div className="p-5 border-b border-white/10">
          <BrandMark size="sm" subtitle="Gestão da Barbearia" />
        </div>

        <nav aria-label="Navegação lateral" className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-[#f2b632] text-black shadow-[0_0_20px_rgba(242,182,50,0.3)]"
                    : "text-zinc-300 hover:bg-white/5 hover:text-[#f2b632]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <Link
            href="/"
            target="_blank"
            className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5 hover:text-[#f2b632] transition"
          >
            <ExternalLink className="h-4 w-4 text-[#f2b632]" aria-hidden="true" />
            <span>Ver página pública</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10 transition"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sair do painel</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-black/85 px-4 py-3 backdrop-blur-md lg:hidden">
        <BrandMark size="sm" subtitle="Painel Admin" />
        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            title="Ver página pública"
            aria-label="Ver página pública"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#f2b632]/50 bg-black/70 text-[#f2b632] hover:bg-[#f2b632] hover:text-black transition"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sair"
            aria-label="Sair do painel"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444]/20 transition"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</div>
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav aria-label="Navegação mobile" className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/90 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-semibold transition ${
                  active ? "text-[#f2b632]" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-10 rounded-full bg-[#f2b632]" />
                )}
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
