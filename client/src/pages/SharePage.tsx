import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { fetchDealQuotes, submitDealApproval } from '../api';
import type { ApprovalDecision, Deal, DealApproval, Quote } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { QuoteVaultLogo } from '../components/QuoteVaultLogo';
import { StatusBadge } from '../components/StatusBadge';

export function SharePage() {
  const { dealId = 'q1-crm' } = useParams<{ dealId: string }>();

  const [deal, setDeal] = useState<Deal | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [approval, setApproval] = useState<DealApproval | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [decision, setDecision] = useState<ApprovalDecision>('Pending');
  const [approverName, setApproverName] = useState('');
  const [comment, setComment] = useState('');
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [editingApproval, setEditingApproval] = useState(false);

  const loadShareData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDealQuotes(dealId);
      setDeal(data.deal);
      setQuotes(data.quotes);
      setApproval(data.approval);

      const hasRecommended = data.quotes.some((q) => q.status === 'Recommended');
      if (data.approval) {
        setDecision(data.approval.decision);
        setApproverName(data.approval.approver_name);
        setComment(data.approval.comment);
      } else {
        setDecision(hasRecommended ? 'Pending' : 'Pending');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load deal comparison.');
    } finally {
      setLoading(false);
    }
  }, [dealId]);

  useEffect(() => {
    void loadShareData();
  }, [loadShareData]);

  const recommendedQuote = quotes.find((q) => q.status === 'Recommended') ?? null;
  const hasRecommendedQuote = recommendedQuote !== null;

  useEffect(() => {
    if (!hasRecommendedQuote && decision === 'Approved') {
      setDecision('Pending');
    }
  }, [hasRecommendedQuote, decision]);

  async function handleApproveSubmit(e: FormEvent) {
    e.preventDefault();
    setApprovalError(null);

    if (decision === 'Approved' && !hasRecommendedQuote) {
      setApprovalError(
        'Approval is unavailable because no vendor quote on this deal is marked as Recommended.'
      );
      return;
    }

    if (approverName.trim().length < 2) {
      setApprovalError('Please enter your full name to record your decision.');
      return;
    }

    setSubmittingApproval(true);
    try {
      const result = await submitDealApproval(dealId, {
        decision,
        approver_name: approverName.trim(),
        comment: comment.trim(),
        vendor_name: recommendedQuote?.vendor_name ?? '',
      });
      setApproval(result.approval);
      setEditingApproval(false);
    } catch (err) {
      setApprovalError(err instanceof Error ? err.message : 'Failed to save stakeholder decision.');
    } finally {
      setSubmittingApproval(false);
    }
  }

  function renderSavedDecisionBanner(saved: DealApproval) {
    if (saved.decision === 'Approved') {
      return (
        <section className="rounded-2xl border border-emerald-300 bg-emerald-50/90 p-6 shadow-2xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                    Approved
                  </span>
                  <h2 className="text-lg font-bold text-emerald-950">Approved for Procurement</h2>
                  {saved.vendor_name && (
                    <span className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      Selected: {saved.vendor_name}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-emerald-900">
                  Signed off by <strong>{saved.approver_name}</strong> on{' '}
                  {formatDateTime(saved.approved_at)}
                </p>
                {saved.comment && (
                  <p className="mt-2 rounded-xl border border-emerald-200 bg-white/80 px-3.5 py-2 text-sm text-slate-700">
                    “{saved.comment}”
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDecision(saved.decision);
                setApproverName(saved.approver_name);
                setComment(saved.comment);
                setApprovalError(null);
                setEditingApproval(true);
              }}
              className="self-start rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              Update Decision
            </button>
          </div>
        </section>
      );
    }

    if (saved.decision === 'Rejected') {
      return (
        <section className="rounded-2xl border border-rose-300 bg-rose-50/90 p-6 shadow-2xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
                <XCircle className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-rose-700 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                    Rejected
                  </span>
                  <h2 className="text-lg font-bold text-rose-950">Rejected by Stakeholder</h2>
                </div>
                <p className="mt-1 text-sm text-rose-900">
                  Reviewed by <strong>{saved.approver_name}</strong> on{' '}
                  {formatDateTime(saved.approved_at)}
                </p>
                {saved.comment && (
                  <p className="mt-2 rounded-xl border border-rose-200 bg-white/80 px-3.5 py-2 text-sm text-slate-700">
                    “{saved.comment}”
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDecision(saved.decision);
                setApproverName(saved.approver_name);
                setComment(saved.comment);
                setApprovalError(null);
                setEditingApproval(true);
              }}
              className="self-start rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-800 transition hover:bg-rose-100"
            >
              Update Decision
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="rounded-2xl border border-amber-300 bg-amber-50/80 p-6 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                  Pending
                </span>
                <h2 className="text-lg font-bold text-amber-950">
                  Stakeholder Decision Pending
                </h2>
              </div>
              <p className="mt-1 text-sm text-amber-900">
                Status updated by <strong>{saved.approver_name}</strong> on{' '}
                {formatDateTime(saved.approved_at)}
              </p>
              {saved.comment && (
                <p className="mt-2 rounded-xl border border-amber-200 bg-white/80 px-3.5 py-2 text-sm text-slate-700">
                  “{saved.comment}”
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setDecision(saved.decision);
              setApproverName(saved.approver_name);
              setComment(saved.comment);
              setApprovalError(null);
              setEditingApproval(true);
            }}
            className="self-start rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
          >
            Update Decision
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Executive Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <QuoteVaultLogo subtitle="Executive Procurement Brief" />
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Prepared for Stakeholder Sign-Off
            </span>
            <Link
              to="/"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              Manager Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            </div>
          </div>
        ) : error || !deal ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-10 text-center shadow-2xs">
            <h1 className="text-xl font-bold text-slate-900">Deal Comparison Not Found</h1>
            <p className="mt-2 text-sm text-slate-600">
              {error ?? `No procurement deal exists with ID "${dealId}".`}
            </p>
          </div>
        ) : (
          <>
            {/* Deal Summary Banner */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
                    <Building2 className="h-3.5 w-3.5" />
                    <span>{deal.department}</span>
                  </div>
                  <h1 className="mt-1 text-2xl font-bold text-slate-900">{deal.title}</h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Comparing {quotes.length} vendor {quotes.length === 1 ? 'quote' : 'quotes'} against an approved annual budget cap.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Budget Cap
                    </p>
                    <p className="text-xl font-bold text-slate-900">
                      {formatCurrency(deal.budget_cap)}
                    </p>
                  </div>

                  {recommendedQuote ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                        Recommended TCO
                      </p>
                      <p className="text-xl font-bold text-emerald-800">
                        {formatCurrency(recommendedQuote.first_year_tco)}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                        Recommended Vendor
                      </p>
                      <p className="text-sm font-bold text-amber-900">None Selected Yet</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Persistent Stakeholder Decision Banner / Sign-Off Form */}
            {approval && !editingApproval ? (
              renderSavedDecisionBanner(approval)
            ) : (
              <section className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-2xs">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="max-w-md space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                      <UserCheck className="h-4 w-4" />
                      <span>Executive Sign-Off</span>
                      {!approval && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 normal-case">
                          Status: Pending
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-slate-900">
                      {recommendedQuote
                        ? `Review & Sign Off: ${recommendedQuote.vendor_name}`
                        : 'Record Stakeholder Decision'}
                    </h2>

                    <p className="text-sm text-slate-600">
                      Select a decision (<strong>Pending</strong>, <strong>Approved</strong>, or{' '}
                      <strong>Rejected</strong>), enter your name and note, and submit to persist your decision.
                    </p>

                    {!hasRecommendedQuote && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <div>
                          <p className="font-semibold text-amber-900">
                            Approval is unavailable — no Recommended vendor selected
                          </p>
                          <p className="mt-0.5 leading-relaxed text-amber-800">
                            A procurement manager must mark a vendor quote as{' '}
                            <strong>Recommended</strong> before this deal can be approved. You can still record a <strong>Pending</strong> or <strong>Rejected</strong> decision.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <form noValidate onSubmit={handleApproveSubmit} className="flex-1 space-y-4 lg:max-w-xl">
                    {approvalError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                      >
                        {approvalError}
                      </div>
                    )}

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Sign-Off Decision *
                      </label>
                      <div
                        role="radiogroup"
                        aria-label="Sign-Off Decision"
                        className="grid grid-cols-3 gap-2.5"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={decision === 'Pending'}
                          onClick={() => {
                            setDecision('Pending');
                            setApprovalError(null);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            decision === 'Pending'
                              ? 'border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-400/25'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Pending
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={decision === 'Approved'}
                          disabled={!hasRecommendedQuote}
                          title={
                            hasRecommendedQuote
                              ? `Approve ${recommendedQuote.vendor_name}`
                              : 'Requires a Recommended vendor quote'
                          }
                          onClick={() => {
                            if (!hasRecommendedQuote) return;
                            setDecision('Approved');
                            setApprovalError(null);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            !hasRecommendedQuote
                              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                              : decision === 'Approved'
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/25'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approved
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={decision === 'Rejected'}
                          onClick={() => {
                            setDecision('Rejected');
                            setApprovalError(null);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            decision === 'Rejected'
                              ? 'border-rose-500 bg-rose-50 text-rose-800 ring-2 ring-rose-500/25'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Rejected
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                          CFO / Stakeholder Name *
                        </label>
                        <input
                          type="text"
                          value={approverName}
                          onChange={(e) => setApproverName(e.target.value)}
                          placeholder="Your Full Name (e.g. Jordan Lee, CFO)"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                          required
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                          Approval Note
                        </label>
                        <input
                          type="text"
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Optional note, conditions, or feedback"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      {editingApproval && (
                        <button
                          type="button"
                          onClick={() => {
                            setApprovalError(null);
                            setEditingApproval(false);
                          }}
                          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={submittingApproval}
                        className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-60 ${
                          decision === 'Approved'
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : decision === 'Rejected'
                              ? 'bg-rose-600 hover:bg-rose-700'
                              : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                      >
                        {decision === 'Approved' ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : decision === 'Rejected' ? (
                          <XCircle className="h-4 w-4" />
                        ) : (
                          <Clock className="h-4 w-4" />
                        )}
                        {submittingApproval
                          ? 'Saving Decision...'
                          : decision === 'Approved'
                            ? 'Submit Approval'
                            : decision === 'Rejected'
                              ? 'Submit Rejection'
                              : 'Save Pending Decision'}
                      </button>
                    </div>
                  </form>
                </div>
              </section>
            )}

            {/* Side-by-Side Comparison Cards */}
            {quotes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-base font-semibold text-slate-900">
                  No vendor quotes have been added to this deal yet.
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Once procurement adds quotes, they will appear here for side-by-side comparison.
                </p>
              </div>
            ) : (
              <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {quotes.map((quote) => {
                  const isRecommended = quote.status === 'Recommended';
                  const overCap = quote.first_year_tco > deal.budget_cap;

                  return (
                    <article
                      key={quote.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-2xs ${
                        isRecommended
                          ? 'border-emerald-300 ring-2 ring-emerald-500/20'
                          : overCap
                            ? 'border-rose-200'
                            : 'border-slate-200'
                      }`}
                    >
                      <div>
                        {isRecommended && (
                          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
                            <Award className="h-3.5 w-3.5" />
                            Top Recommendation
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-bold text-slate-900">
                              {quote.vendor_name}
                            </h3>
                            <p className="text-sm font-medium text-slate-500">{quote.plan_tier}</p>
                          </div>
                          <StatusBadge status={quote.status} />
                        </div>

                        <div
                          className={`mt-5 grid grid-cols-3 gap-2 rounded-xl border p-3.5 ${
                            overCap
                              ? 'border-rose-200 bg-rose-50/40'
                              : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          <div>
                            <p className="text-[11px] font-semibold uppercase text-slate-500">
                              Upfront
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-slate-900">
                              {formatCurrency(quote.upfront_cost)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-semibold uppercase text-slate-500">
                              Monthly
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-slate-900">
                              {formatCurrency(quote.monthly_cost)}
                            </p>
                          </div>
                          <div>
                            <p
                              className={`text-[11px] font-semibold uppercase ${
                                overCap ? 'text-rose-700' : 'text-indigo-600'
                              }`}
                            >
                              1st-Yr TCO
                            </p>
                            <p
                              className={`mt-0.5 text-sm font-extrabold ${
                                overCap ? 'text-rose-600' : 'text-indigo-700'
                              }`}
                            >
                              {formatCurrency(quote.first_year_tco)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span>
                            {quote.billing_cycle} · {quote.contract_months} mo term
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 font-semibold ${
                              overCap
                                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {overCap
                              ? `+${formatCurrency(quote.first_year_tco - deal.budget_cap)} over budget`
                              : `${formatCurrency(deal.budget_cap - quote.first_year_tco)} under budget`}
                          </span>
                        </div>

                        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                              Key Highlights
                            </p>
                            <p className="mt-1 leading-relaxed text-slate-700">
                              {quote.key_highlights || 'No highlights listed.'}
                            </p>
                          </div>

                          <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3">
                            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">
                              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                              Risk Flags
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-amber-950">
                              {quote.risk_flags || 'No risks flagged.'}
                            </p>
                          </div>

                          {quote.manager_notes && (
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Procurement Notes
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {quote.manager_notes}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                        Last updated {formatDateTime(quote.updated_at)}
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
