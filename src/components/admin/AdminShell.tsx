"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Users,
  BarChart3,
  Scissors,
  Clock,
  UserCog,
  LogOut,
  ExternalLink,
  MoreHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";

interface CurrentBarber {
  id: string;
  name: string;
  email?: string;
  role: "ADMIN" | "BARBER";
}

interface NavItem {
  href: string;
  label: string;
  barberLabel?: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  {
    href: "/admin/financeiro",
    label: "Financeiro",
    barberLabel: "Meu Financeiro",
    icon: BarChart3,
  },
  { href: "/admin/servicos", label: "Serviços", icon: Scissors, adminOnly: true },
  { href: "/admin/horarios", label: "Horários", icon: Clock, adminOnly: true },
  { href: "/admin/equipe", label: "Equipe", icon: UserCog, adminOnly: true },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [currentBarber, setCurrentBarber] = useState<CurrentBarber | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (pathname === "/admin/login") return;
    let active = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.barber) {
          setCurrentBarber(data.barber);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const isOwner = currentBarber?.role === "ADMIN";
  const isBarber = currentBarber?.role === "BARBER";
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isOwner);
  const mobilePrimaryItems = NAV_ITEMS.filter((item) => !item.adminOnly);
  const mobileMoreItems: Array<{ href: string; label: string; icon: LucideIcon }> = [
    { href: "/admin/servicos", label: "Serviços & Produtos", icon: Scissors },
    { href: "/admin/horarios", label: "Horários", icon: Clock },
    { href: "/admin/equipe", label: "Equipe", icon: UserCog },
  ];
  const isMoreRouteActive = mobileMoreItems.some((item) =>
    pathname.startsWith(item.href)
  );
  const roleLabel = isOwner ? "Dono" : "Barbeiro";
  const mobileSubtitle = currentBarber
    ? `${currentBarber.name} · ${roleLabel}`
    : "Painel Admin";

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="mk-app relative z-10 min-h-screen bg-transparent text-zinc-100 flex flex-col lg:flex-row">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:z-20 border-r border-white/10 bg-black/85 backdrop-blur-md">
        <div className="p-5 border-b border-white/10 space-y-3">
          <BrandMark size="sm" subtitle="Gestão da Barbearia" />
          {currentBarber && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <span className="truncate text-xs font-semibold text-zinc-100">
                {currentBarber.name}
              </span>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  isOwner
                    ? "border-[#f2b632]/40 bg-[#f2b632]/15 text-[#f2b632]"
                    : "border-white/15 bg-white/10 text-zinc-300"
                }`}
              >
                {roleLabel}
              </span>
            </div>
          )}
        </div>

        <nav aria-label="Navegação lateral" className="flex-1 p-3 space-y-1.5">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            const label = isBarber && item.barberLabel ? item.barberLabel : item.label;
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
                <span>{label}</span>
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
        <BrandMark size="sm" subtitle={mobileSubtitle} />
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

      {/* Mobile "Mais" Drawer for ADMIN */}
      {isOwner && moreOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu Mais"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mais opções do painel"
            className="fixed inset-x-0 bottom-[60px] z-50 rounded-t-2xl border-t border-[#f2b632]/30 bg-[#0d0d10]/95 px-4 pt-4 pb-5 shadow-[0_-12px_40px_rgba(0,0,0,0.85)] backdrop-blur-xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f2b632]">
                Gestão da Barbearia
              </p>
              <button
                type="button"
                aria-label="Fechar menu"
                onClick={() => setMoreOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1.5">
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "border-[#f2b632]/50 bg-[#f2b632] text-black shadow-[0_0_20px_rgba(242,182,50,0.25)]"
                        : "border-white/10 bg-white/[0.03] text-zinc-200 hover:border-[#f2b632]/40 hover:text-[#f2b632]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation */}
      <nav aria-label="Navegação mobile" className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-black/90 backdrop-blur-md lg:hidden">
        <div className={`grid ${isOwner ? "grid-cols-4" : "grid-cols-3"}`}>
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href) && !moreOpen;
            const label = isBarber && item.barberLabel ? item.barberLabel : item.label;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition ${
                  active ? "text-[#f2b632]" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-10 rounded-full bg-[#f2b632]" />
                )}
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            );
          })}

          {isOwner && (
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              aria-haspopup="dialog"
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition ${
                isMoreRouteActive || moreOpen
                  ? "text-[#f2b632]"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {(isMoreRouteActive || moreOpen) && (
                <span className="absolute top-0 h-0.5 w-10 rounded-full bg-[#f2b632]" />
              )}
              <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
              <span className="max-w-full truncate">Mais</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
