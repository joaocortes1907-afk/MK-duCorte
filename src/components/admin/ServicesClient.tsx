"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Pencil, Power, Clock, Loader2, X, Package, Scissors } from "lucide-react";
import {
  formatCurrencyBRL,
  formatDurationMin,
  parseCurrencyInputToCents,
} from "@/lib/format";

interface ServiceItem {
  id: string;
  name: string;
  priceCents: number;
  durationMin: number;
  isActive: boolean;
  sortOrder: number;
}

interface ProductItem {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  stockQty: number | null;
  isActive: boolean;
  sortOrder: number;
}

export function ServicesClient() {
  const [activeTab, setActiveTab] = useState<"services" | "products">("services");

  // Services state
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [priceStr, setPriceStr] = useState("");
  const [durationMin, setDurationMin] = useState("30");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Products state
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productName, setProductName] = useState("");
  const [productDesc, setProductDesc] = useState("");
  const [productPriceStr, setProductPriceStr] = useState("");
  const [productStockStr, setProductStockStr] = useState("");
  const [productIsActive, setProductIsActive] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/services");
      const data = await res.json();
      if (res.ok) setServices(data.services ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch("/api/admin/products");
      const data = await res.json();
      if (res.ok) setProducts(data.products ?? []);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
    loadProducts();
  }, [loadServices, loadProducts]);

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setPriceStr("");
    setDurationMin("30");
    setError(null);
    setShowModal(true);
  };

  const openEdit = (s: ServiceItem) => {
    setEditingId(s.id);
    setName(s.name);
    setPriceStr((s.priceCents / 100).toFixed(2).replace(".", ","));
    setDurationMin(String(s.durationMin));
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceCents = parseCurrencyInputToCents(priceStr);
    const dur = Number.parseInt(durationMin, 10);
    if (priceCents < 100) {
      setError("Informe um valor mínimo de R$ 1,00.");
      return;
    }
    if (Number.isNaN(dur) || dur < 15) {
      setError("A duração mínima é 15 minutos.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const url = editingId ? `/api/admin/services/${editingId}` : "/api/admin/services";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, priceCents, durationMin: dur }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao salvar serviço.");
        return;
      }
      setShowModal(false);
      loadServices();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s: ServiceItem) => {
    const res = await fetch(`/api/admin/services/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    if (res.ok) loadServices();
  };

  const openCreateProduct = () => {
    setEditingProductId(null);
    setProductName("");
    setProductDesc("");
    setProductPriceStr("");
    setProductStockStr("");
    setProductIsActive(true);
    setProductError(null);
    setShowProductModal(true);
  };

  const openEditProduct = (p: ProductItem) => {
    setEditingProductId(p.id);
    setProductName(p.name);
    setProductDesc(p.description ?? "");
    setProductPriceStr((p.priceCents / 100).toFixed(2).replace(".", ","));
    setProductStockStr(p.stockQty != null ? String(p.stockQty) : "");
    setProductIsActive(p.isActive);
    setProductError(null);
    setShowProductModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = productName.trim();
    const priceCents = parseCurrencyInputToCents(productPriceStr);
    const trimmedStock = productStockStr.trim();
    const stockQty = trimmedStock === "" ? null : Number.parseInt(trimmedStock, 10);

    if (trimmedName.length < 2) {
      setProductError("Informe o nome do produto (mínimo 2 caracteres).");
      return;
    }
    if (priceCents < 100) {
      setProductError("Informe um valor mínimo de R$ 1,00.");
      return;
    }
    if (stockQty !== null && (Number.isNaN(stockQty) || stockQty < 0)) {
      setProductError("O estoque deve ser um número inteiro maior ou igual a 0, ou vazio para ilimitado.");
      return;
    }

    setSavingProduct(true);
    setProductError(null);
    try {
      const url = editingProductId
        ? `/api/admin/products/${editingProductId}`
        : "/api/admin/products";
      const method = editingProductId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          description: productDesc.trim() || null,
          priceCents,
          stockQty,
          isActive: productIsActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProductError(data.error ?? "Erro ao salvar produto.");
        return;
      }
      setShowProductModal(false);
      loadProducts();
    } catch {
      setProductError("Erro de conexão ao salvar produto.");
    } finally {
      setSavingProduct(false);
    }
  };

  const toggleProductActive = async (p: ProductItem) => {
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    if (res.ok) loadProducts();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b632]">
            Catálogo
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            {activeTab === "services" ? "Serviços" : "Produtos"}
          </h1>
          <p className="text-xs text-zinc-300">
            {activeTab === "services"
              ? "Altere preços, durações ou pause serviços sem afetar o histórico financeiro passado."
              : "Gerencie pomadas, óleos e itens de balcão disponíveis para venda na comanda ou avulsa."}
          </p>
        </div>
        {activeTab === "services" ? (
          <button
            type="button"
            onClick={openCreate}
            className="mk-btn-gold inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo Serviço
          </button>
        ) : (
          <button
            type="button"
            onClick={openCreateProduct}
            className="mk-btn-gold inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold uppercase tracking-wider"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo Produto
          </button>
        )}
      </div>

      {/* Segmented Tab Switcher */}
      <div className="inline-flex rounded-full border border-white/15 bg-black/70 p-1">
        <button
          type="button"
          onClick={() => setActiveTab("services")}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider transition ${
            activeTab === "services"
              ? "bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
              : "text-zinc-300 hover:text-white"
          }`}
        >
          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
          Serviços
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider transition ${
            activeTab === "products"
              ? "bg-[#f2b632] text-black shadow-[0_0_16px_rgba(242,182,50,0.3)]"
              : "text-zinc-300 hover:text-white"
          }`}
        >
          <Package className="h-3.5 w-3.5" aria-hidden="true" />
          Produtos
        </button>
      </div>

      {activeTab === "services" ? (
        loading ? (
          <div className="mk-card-glass flex items-center justify-center gap-2 rounded-2xl border py-16 text-sm text-zinc-300">
            <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" aria-hidden="true" />
            Carregando serviços...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {services.map((s) => (
              <div
                key={s.id}
                className={`mk-card-glass rounded-2xl border border-l-4 p-4 flex items-center justify-between gap-4 transition ${
                  s.isActive
                    ? "border-l-[#f2b632] hover:border-[#f2b632]/70"
                    : "border-l-zinc-600 opacity-60"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-white">{s.name}</h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        s.isActive
                          ? "bg-[#22C55E]/15 text-[#22C55E]"
                          : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {s.isActive ? "Ativo" : "Pausado"}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-2 text-xs text-zinc-300 tabular-nums">
                    <span className="font-bold text-[#f2b632] text-sm">
                      {formatCurrencyBRL(s.priceCents)}
                    </span>
                    <span className="text-zinc-500">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                      {formatDurationMin(s.durationMin)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(s)}
                    title="Editar serviço"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-zinc-300 transition hover:border-[#3A3A42] hover:text-white"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(s)}
                    title={s.isActive ? "Pausar serviço" : "Ativar serviço"}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                      s.isActive
                        ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444]/20"
                        : "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20"
                    }`}
                  >
                    <Power className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : loadingProducts ? (
        <div className="mk-card-glass flex items-center justify-center gap-2 rounded-2xl border py-16 text-sm text-zinc-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#f2b632]" aria-hidden="true" />
          Carregando produtos...
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#242428] bg-[#111113]/60 p-12 text-center space-y-2">
          <Package className="mx-auto h-8 w-8 text-zinc-500" aria-hidden="true" />
          <p className="font-semibold text-zinc-200">Nenhum produto cadastrado</p>
          <p className="text-xs text-zinc-500">
            Clique em &ldquo;Novo Produto&rdquo; para adicionar pomadas, óleos ou itens de barbearia.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {products.map((p) => (
            <div
              key={p.id}
              className={`mk-card-glass rounded-2xl border border-l-4 p-4 flex items-center justify-between gap-4 transition ${
                p.isActive
                  ? "border-l-[#f2b632] hover:border-[#f2b632]/70"
                  : "border-l-zinc-600 opacity-60"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-white truncate">{p.name}</h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      p.isActive
                        ? "bg-[#22C55E]/15 text-[#22C55E]"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {p.isActive ? "Ativo" : "Pausado"}
                  </span>
                </div>
                {p.description && (
                  <p className="text-xs text-zinc-400 line-clamp-2">{p.description}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs tabular-nums">
                  <span className="font-bold text-[#f2b632] text-sm">
                    {formatCurrencyBRL(p.priceCents)}
                  </span>
                  <span className="text-zinc-500">·</span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      p.stockQty === 0
                        ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]"
                        : p.stockQty != null
                          ? "border-[#f2b632]/30 bg-[#f2b632]/10 text-[#f2b632]"
                          : "border-white/15 bg-white/5 text-zinc-300"
                    }`}
                  >
                    {p.stockQty != null ? `Estoque: ${p.stockQty} un.` : "Estoque ilimitado"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditProduct(p)}
                  title="Editar produto"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#242428] bg-[#18181B] text-zinc-300 transition hover:border-[#3A3A42] hover:text-white"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleProductActive(p)}
                  title={p.isActive ? "Pausar produto" : "Ativar produto"}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                    p.isActive
                      ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444]/20"
                      : "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20"
                  }`}
                >
                  <Power className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Criar / Editar Serviço */}
      {showModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="mk-card-glass w-full max-w-md rounded-2xl border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingId ? "Editar Serviço" : "Novo Serviço"}
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setShowModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {error && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {error}
              </div>
            )}
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nome do Serviço
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Corte Degradê"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Valor (R$)
                  </label>
                  <input
                    type="text"
                    required
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value)}
                    placeholder="40,00"
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums placeholder:text-zinc-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Duração (min)
                  </label>
                  <select
                    value={durationMin}
                    onChange={(e) => setDurationMin(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white focus:border-white focus:outline-none"
                  >
                    {[15, 30, 45, 60, 75, 90, 120].map((m) => (
                      <option key={m} value={m}>
                        {formatDurationMin(m)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {saving ? "Salvando..." : "Salvar Serviço"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Criar / Editar Produto */}
      {showProductModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="mk-card-glass w-full max-w-md rounded-2xl border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingProductId ? "Editar Produto" : "Novo Produto"}
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setShowProductModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {productError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
                {productError}
              </div>
            )}
            <form onSubmit={handleSaveProduct} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nome do Produto
                </label>
                <input
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Ex: Pomada Modeladora Matte"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Descrição (opcional)
                </label>
                <input
                  type="text"
                  value={productDesc}
                  onChange={(e) => setProductDesc(e.target.value)}
                  placeholder="Ex: Fixação forte com efeito seco, 150g"
                  className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Preço (R$)
                  </label>
                  <input
                    type="text"
                    required
                    value={productPriceStr}
                    onChange={(e) => setProductPriceStr(e.target.value)}
                    placeholder="45,00"
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Estoque (opcional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={productStockStr}
                    onChange={(e) => setProductStockStr(e.target.value)}
                    placeholder="Ilimitado"
                    className="w-full min-h-[44px] rounded-xl border border-[#242428] bg-[#18181B] px-3 text-sm text-white tabular-nums placeholder:text-zinc-500 focus:border-[#f2b632] focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Deixe vazio para ilimitado
                  </p>
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#242428] bg-[#18181B] p-3 text-xs text-zinc-200">
                <input
                  type="checkbox"
                  checked={productIsActive}
                  onChange={(e) => setProductIsActive(e.target.checked)}
                  className="accent-[#f2b632]"
                />
                Produto ativo (disponível para venda na comanda e balcão)
              </label>
              <button
                type="submit"
                disabled={savingProduct}
                className="mk-btn-gold w-full min-h-[46px] rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {savingProduct ? "Salvando..." : "Salvar Produto"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
