import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BadgeDollarSign,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  FolderPlus,
  LogOut,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  clearAuthSession,
  createDeal,
  createQuote,
  deleteQuote,
  fetchDealQuotes,
  fetchDeals,
  getStoredUser,
  updateDeal,
  updateQuote,
  type QuotePayload,
} from '../api';
import type { Deal, DealApproval, Quote } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { QuoteVaultLogo } from '../components/QuoteVaultLogo';
import { StatusBadge } from '../components/StatusBadge';
import { QuoteModal } from '../components/QuoteModal';
import { NewDealModal } from '../components/NewDealModal';
import { McpGuideModal } from '../components/McpGuideModal';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';

export function DashboardPage() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const [deals, setDeals] = useState<Deal[]>([]);
  const [selectedDealId, setSelectedDealId] = useState<string>('q1-crm');
  const [activeDeal, setActiveDeal] = useState<Deal | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [approval, setApproval] = useState<DealApproval | null>(null);

  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [mcpGuideOpen, setMcpGuideOpen] = useState(false);
  const [quoteToDelete, setQuoteToDelete] = useState<Quote | null>(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  const loadDealBoard = useCallback(
    async (dealId: string, showSpinner = false) => {
      if (showSpinner) setRefreshing(true);
      try {
        const data = await fetchDealQuotes(dealId);
        setActiveDeal(data.deal);
        setQuotes(data.quotes);
        setApproval(data.approval);
        setLastSyncedAt(new Date());
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load deal quotes.');
      } finally {
        setInitialLoading(false);
        if (showSpinner) setRefreshing(false);
      }
    },
    []
  );

  // Load deal list on mount
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const dealList = await fetchDeals();
        if (!active) return;
        setDeals(dealList);
        const defaultId =
          dealList.find((d) => d.id === 'q1-crm')?.id ?? dealList[0]?.id ?? 'q1-crm';
        setSelectedDealId(defaultId);
        await loadDealBoard(defaultId, false);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load workspace.');
        setInitialLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadDealBoard]);

  // Auto-poll every 4 seconds so quotes pushed by Claude appear automatically
  useEffect(() => {
    if (!selectedDealId) return;
    const interval = setInterval(() => {
      void loadDealBoard(selectedDealId, false);
    }, 4000);
    return () => clearInterval(interval);
  }, [selectedDealId, loadDealBoard]);

  function handleSelectDeal(dealId: string) {
    setSelectedDealId(dealId);
    setInitialLoading(true);
    void loadDealBoard(dealId, false);
  }

  async function handleCopyShareLink() {
    const shareUrl = `${window.location.origin}/share/${selectedDealId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('CFO approval share link copied to clipboard');
    } catch {
      showToast(`Share URL: ${shareUrl}`);
    }
  }

  function handleLogout() {
    clearAuthSession();
    navigate('/login', { replace: true });
  }

  async function handleSaveQuote(payload: QuotePayload, existingId?: string) {
    if (existingId) {
      await updateQuote(existingId, payload);
      showToast(`Updated quote for ${payload.vendor_name}`);
    } else {
      await createQuote(payload);
      showToast(`Added quote for ${payload.vendor_name}`);
    }
    await loadDealBoard(selectedDealId, false);
  }

  async function handleSaveDeal(
    payload: {
      title: string;
      department: string;
      budget_cap: number;
    },
    existingDealId?: string
  ) {
    if (existingDealId) {
      const updated = await updateDeal(existingDealId, payload);
      const updatedDeals = await fetchDeals();
      setDeals(updatedDeals);
      await loadDealBoard(updated.id, false);
      showToast(`Updated deal board "${updated.title}"`);
    } else {
      const created = await createDeal(payload);
      const updatedDeals = await fetchDeals();
      setDeals(updatedDeals);
      setSelectedDealId(created.id);
      await loadDealBoard(created.id, false);
      showToast(`Created deal board "${created.title}"`);
    }
  }

  async function handleConfirmDelete() {
    if (!quoteToDelete) return;
    setDeleting(true);
    try {
      await deleteQuote(quoteToDelete.id);
      showToast(`Deleted quote for ${quoteToDelete.vendor_name}`);
      setQuoteToDelete(null);
      await loadDealBoard(selectedDealId, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete quote.');
    } finally {
      setDeleting(false);
    }
  }

  // KPI calculations
  const kpis = useMemo(() => {
    const activeQuotes = quotes.filter((q) => q.status !== 'Rejected');
    const pool = activeQuotes.length > 0 ? activeQuotes : quotes;
    const lowestQuote =
      pool.length > 0
        ? pool.reduce((min, q) => (q.first_year_tco < min.first_year_tco ? q : min), pool[0])
        : null;

    const budgetCap = activeDeal?.budget_cap ?? 0;
    let budgetDeltaPct: number | null = null;
    if (lowestQuote && budgetCap > 0) {
      budgetDeltaPct = Math.round(((budgetCap - lowestQuote.first_year_tco) / budgetCap) * 100);
    }

    const recommended = quotes.find((q) => q.status === 'Recommended') ?? null;

    return {
      totalQuotes: quotes.length,
      underReviewCount: quotes.filter((q) => q.status === 'Under Review').length,
      recommendedCount: quotes.filter((q) => q.status === 'Recommended').length,
      lowestQuote,
      budgetCap,
      budgetDeltaPct,
      recommended,
    };
  }, [quotes, activeDeal]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <QuoteVaultLogo subtitle="Vendor Quote & Deal Comparison Workspace" />

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <select
                value={selectedDealId}
                onChange={(e) => handleSelectDeal(e.target.value)}
                aria-label="Select deal board"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                {deals.map((deal) => (
                  <option key={deal.id} value={deal.id}>
                    {deal.title} ({deal.department})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  const targetDeal =
                    activeDeal ?? deals.find((d) => d.id === selectedDealId) ?? null;
                  if (!targetDeal) return;
                  setEditingDeal(targetDeal);
                  setDealModalOpen(true);
                }}
                disabled={!activeDeal && deals.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
                title="Edit selected deal"
              >
                <Pencil className="h-4 w-4 text-slate-600" />
                <span className="hidden sm:inline">Edit Deal</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingDeal(null);
                  setDealModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
              >
                <FolderPlus className="h-4 w-4 text-indigo-600" />
                <span className="hidden sm:inline">New Deal</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <Share2 className="h-4 w-4 text-indigo-600" />
              <span>Copy CFO Share Link</span>
            </button>

            <button
              type="button"
              onClick={() => setMcpGuideOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plug className="h-4 w-4" />
              <span>MCP Setup Guide</span>
            </button>

            <div className="hidden h-6 w-px bg-slate-200 lg:block" />

            <div className="flex items-center gap-2">
              {user && (
                <span className="hidden text-right text-xs lg:block">
                  <span className="block font-semibold text-slate-800">{user.name}</span>
                  <span className="block text-slate-500">{user.role}</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden md:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Sub-header: Deal Metadata + Live Sync Indicator */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">
                {activeDeal?.title ?? 'Loading Deal...'}
              </h1>
              {activeDeal && (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-600">
                  ID: {activeDeal.id}
                </span>
              )}
              {approval && approval.decision === 'Approved' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  CFO Approved by {approval.approver_name}
                </span>
              )}
              {approval && approval.decision === 'Rejected' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  CFO Rejected by {approval.approver_name}
                </span>
              )}
              {approval && approval.decision === 'Pending' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  CFO Decision: Pending ({approval.approver_name})
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {activeDeal
                ? `${activeDeal.department} · Compare 1st-year TCO, contractual risks, and stakeholder sign-off`
                : 'Fetching procurement board...'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-medium text-emerald-800">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>
                Live Sync (4s)
                {lastSyncedAt
                  ? ` · ${lastSyncedAt.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}`
                  : ''}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void loadDealBoard(selectedDealId, true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <Link
              to={`/share/${selectedDealId}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <span>Preview CFO View</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => {
                setEditingQuote(null);
                setQuoteModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Quote Manually
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* KPI Strip (4 Cards) */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Vendor Quotes
              </span>
              <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{kpis.totalQuotes}</p>
            <p className="mt-1 text-xs text-slate-500">
              {kpis.recommendedCount} recommended · {kpis.underReviewCount} under review
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Lowest 1st-Year TCO
              </span>
              <BadgeDollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-3xl font-bold text-slate-900">
                {kpis.lowestQuote ? formatCurrency(kpis.lowestQuote.first_year_tco) : '—'}
              </p>
              {kpis.budgetDeltaPct !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    kpis.budgetDeltaPct >= 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {kpis.budgetDeltaPct >= 0
                    ? `${kpis.budgetDeltaPct}% under budget`
                    : `${Math.abs(kpis.budgetDeltaPct)}% over budget`}
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs text-slate-500">
              {kpis.lowestQuote ? kpis.lowestQuote.vendor_name : 'No quotes added yet'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Department Budget Cap
              </span>
              <Calendar className="h-4 w-4 text-slate-500" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {activeDeal ? formatCurrency(activeDeal.budget_cap) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {activeDeal?.department ?? 'Department'} · 12-month cap
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Recommended Vendor
              </span>
              <Award className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 truncate text-xl font-bold text-slate-900">
              {kpis.recommended ? kpis.recommended.vendor_name : 'Pending Selection'}
            </p>
            <p className="mt-1 truncate text-xs text-slate-500">
              {kpis.recommended
                ? `${kpis.recommended.plan_tier} · ${formatCurrency(kpis.recommended.first_year_tco)}/yr`
                : 'Mark a quote as Recommended'}
            </p>
          </div>
        </section>

        {/* Loading State */}
        {initialLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
              />
            ))}
          </div>
        ) : quotes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-indigo-500" />
            <h2 className="mt-3 text-lg font-semibold text-slate-900">
              No vendor quotes on this deal board yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Push a quote directly from Claude using the MCP connector, or add one manually to begin comparing TCO and risks.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setMcpGuideOpen(true)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Open MCP Setup Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingQuote(null);
                  setQuoteModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add Quote Manually
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Side-by-Side Vendor Quote Comparison Cards */}
            <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {quotes.map((quote) => {
                const isRecommended = quote.status === 'Recommended';
                const overBudget =
                  activeDeal !== null && quote.first_year_tco > activeDeal.budget_cap;

                return (
                  <article
                    key={quote.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-2xs transition ${
                      isRecommended
                        ? 'border-emerald-300 ring-2 ring-emerald-500/15'
                        : overBudget
                          ? 'border-rose-200 hover:border-rose-300'
                          : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="truncate text-lg font-bold text-slate-900">
                            {quote.vendor_name}
                          </h2>
                          <p className="mt-0.5 text-sm font-medium text-slate-500">
                            {quote.plan_tier}
                          </p>
                        </div>
                        <StatusBadge status={quote.status} />
                      </div>

                      {/* Pricing Summary */}
                      <div
                        className={`mt-5 grid grid-cols-3 gap-2 rounded-xl border p-3.5 ${
                          overBudget
                            ? 'border-rose-200 bg-rose-50/40'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Upfront
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900">
                            {formatCurrency(quote.upfront_cost)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Monthly
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900">
                            {formatCurrency(quote.monthly_cost)}
                          </p>
                        </div>
                        <div>
                          <p
                            className={`text-[11px] font-semibold uppercase tracking-wide ${
                              overBudget ? 'text-rose-700' : 'text-indigo-600'
                            }`}
                          >
                            1st-Year TCO
                          </p>
                          <p
                            className={`mt-0.5 text-sm font-extrabold ${
                              overBudget ? 'text-rose-600' : 'text-indigo-700'
                            }`}
                          >
                            {formatCurrency(quote.first_year_tco)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {quote.billing_cycle} billing · {quote.contract_months}-month term
                        </span>
                        {activeDeal && (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 font-semibold ${
                              overBudget
                                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {overBudget
                              ? `+${formatCurrency(quote.first_year_tco - activeDeal.budget_cap)} over budget`
                              : `${formatCurrency(activeDeal.budget_cap - quote.first_year_tco)} under cap`}
                          </span>
                        )}
                      </div>

                      {/* Highlights, Risks, Notes */}
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                            Key Highlights
                          </p>
                          <p className="mt-1 leading-relaxed text-slate-700">
                            {quote.key_highlights || 'No highlights noted.'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3">
                          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">
                            <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                            Risk Flags
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-amber-950">
                            {quote.risk_flags || 'No contractual risk flags recorded.'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Manager Notes
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {quote.manager_notes || 'No internal notes yet.'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="text-[11px] text-slate-400">
                        Updated {formatDateTime(quote.updated_at)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuote(quote);
                            setQuoteModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuoteToDelete(quote)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                          title="Delete quote"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Structured Comparison Table */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Side-by-Side TCO &amp; Risk Matrix
                  </h2>
                  <p className="text-xs text-slate-500">
                    Quick financial comparison across all quotes on {activeDeal?.title}
                  </p>
                </div>
                {activeDeal && (
                  <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    Budget Cap: {formatCurrency(activeDeal.budget_cap)}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Vendor</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Upfront</th>
                      <th className="px-4 py-3">Monthly</th>
                      <th className="px-4 py-3">1st-Year TCO</th>
                      <th className="px-4 py-3">Term</th>
                      <th className="px-6 py-3">Primary Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {quotes.map((q) => {
                      const overCap = activeDeal && q.first_year_tco > activeDeal.budget_cap;
                      return (
                        <tr key={q.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5">
                            <p className="font-semibold text-slate-900">{q.vendor_name}</p>
                            <p className="text-xs text-slate-500">{q.plan_tier}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={q.status} />
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-700">
                            {formatCurrency(q.upfront_cost)}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-700">
                            {formatCurrency(q.monthly_cost)}/mo
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`font-bold ${
                                  overCap ? 'text-rose-600' : 'text-indigo-700'
                                }`}
                              >
                                {formatCurrency(q.first_year_tco)}
                              </span>
                              {overCap && activeDeal && (
                                <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                  Over budget
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-slate-600">
                            {q.contract_months} mo ({q.billing_cycle})
                          </td>
                          <td className="max-w-xs px-6 py-3.5 text-xs text-slate-600">
                            {q.risk_flags ? (
                              <span className="inline-flex items-start gap-1.5">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                                <span>{q.risk_flags}</span>
                              </span>
                            ) : (
                              'None flagged'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Modals */}
      <QuoteModal
        isOpen={quoteModalOpen}
        dealId={selectedDealId}
        initialQuote={editingQuote}
        onClose={() => {
          setQuoteModalOpen(false);
          setEditingQuote(null);
        }}
        onSave={handleSaveQuote}
      />

      <NewDealModal
        isOpen={dealModalOpen}
        initialDeal={editingDeal}
        existingDeals={deals}
        onClose={() => {
          setDealModalOpen(false);
          setEditingDeal(null);
        }}
        onSubmit={handleSaveDeal}
      />

      <McpGuideModal isOpen={mcpGuideOpen} onClose={() => setMcpGuideOpen(false)} />

      <DeleteConfirmModal
        quote={quoteToDelete}
        deleting={deleting}
        onCancel={() => setQuoteToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
