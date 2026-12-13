import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Quote, QuoteStatus } from '../types';
import type { QuotePayload } from '../api';
import { formatCurrency } from '../utils/format';

interface QuoteModalProps {
  isOpen: boolean;
  dealId: string;
  initialQuote: Quote | null;
  onClose: () => void;
  onSave: (payload: QuotePayload, existingId?: string) => Promise<void>;
}

export function QuoteModal({
  isOpen,
  dealId,
  initialQuote,
  onClose,
  onSave,
}: QuoteModalProps) {
  const [vendorName, setVendorName] = useState('');
  const [planTier, setPlanTier] = useState('');
  const [upfrontCost, setUpfrontCost] = useState('0');
  const [monthlyCost, setMonthlyCost] = useState('0');
  const [billingCycle, setBillingCycle] = useState('Annual');
  const [contractMonths, setContractMonths] = useState('12');
  const [status, setStatus] = useState<QuoteStatus>('Under Review');
  const [keyHighlights, setKeyHighlights] = useState('');
  const [riskFlags, setRiskFlags] = useState('');
  const [managerNotes, setManagerNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initialQuote) {
      setVendorName(initialQuote.vendor_name);
      setPlanTier(initialQuote.plan_tier);
      setUpfrontCost(String(initialQuote.upfront_cost));
      setMonthlyCost(String(initialQuote.monthly_cost));
      setBillingCycle(initialQuote.billing_cycle);
      setContractMonths(String(initialQuote.contract_months));
      setStatus(initialQuote.status);
      setKeyHighlights(initialQuote.key_highlights);
      setRiskFlags(initialQuote.risk_flags);
      setManagerNotes(initialQuote.manager_notes);
    } else {
      setVendorName('');
      setPlanTier('');
      setUpfrontCost('0');
      setMonthlyCost('0');
      setBillingCycle('Annual');
      setContractMonths('12');
      setStatus('Under Review');
      setKeyHighlights('');
      setRiskFlags('');
      setManagerNotes('');
    }
  }, [isOpen, initialQuote]);

  if (!isOpen) return null;

  const parsedUpfront = Number(upfrontCost) || 0;
  const parsedMonthly = Number(monthlyCost) || 0;
  const previewTco =
    Math.round((Math.max(0, parsedUpfront) + Math.max(0, parsedMonthly) * 12) * 100) / 100;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!vendorName.trim()) {
      setError('Vendor name is required.');
      return;
    }
    if (!planTier.trim()) {
      setError('Plan tier is required.');
      return;
    }

    const upfrontNum = Number(upfrontCost);
    const monthlyNum = Number(monthlyCost);
    const monthsNum = Number(contractMonths);

    if (upfrontCost.trim() === '' || Number.isNaN(upfrontNum) || upfrontNum < 0) {
      setError('Upfront cost must be $0 or a positive number.');
      return;
    }
    if (monthlyCost.trim() === '' || Number.isNaN(monthlyNum) || monthlyNum < 0) {
      setError('Monthly cost must be $0 or a positive number.');
      return;
    }
    if (contractMonths.trim() === '' || !Number.isInteger(monthsNum) || monthsNum < 1) {
      setError('Contract length must be a whole number of at least 1 month.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          deal_id: dealId,
          vendor_name: vendorName.trim(),
          plan_tier: planTier.trim(),
          upfront_cost: upfrontNum,
          monthly_cost: monthlyNum,
          billing_cycle: billingCycle.trim() || 'Annual',
          contract_months: monthsNum,
          key_highlights: keyHighlights.trim(),
          risk_flags: riskFlags.trim(),
          manager_notes: managerNotes.trim(),
          status,
        },
        initialQuote?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quote.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {initialQuote ? `Edit Quote — ${initialQuote.vendor_name}` : 'Add Vendor Quote'}
            </h2>
            <p className="text-xs text-slate-500">
              Changes save immediately to SQLite and sync across manager &amp; CFO views.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Vendor Name *
              </label>
              <input
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="e.g. Salesforce Starter"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Plan Tier *
              </label>
              <input
                type="text"
                value={planTier}
                onChange={(e) => setPlanTier(e.target.value)}
                placeholder="e.g. Enterprise (15 Seats)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Upfront Fee (USD)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={upfrontCost}
                onChange={(e) => setUpfrontCost(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Monthly Cost (USD)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={monthlyCost}
                onChange={(e) => setMonthlyCost(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Billing Cycle
              </label>
              <select
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="Annual">Annual</option>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Multi-Year">Multi-Year</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Contract Months
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={contractMonths}
                onChange={(e) => setContractMonths(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                Calculated 1st-Year TCO
              </p>
              <p className="text-xs text-indigo-600/80">Upfront + (Monthly × 12 months)</p>
            </div>
            <p className="text-xl font-bold text-indigo-900">{formatCurrency(previewTco)}</p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Evaluation Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as QuoteStatus)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="Under Review">Under Review</option>
              <option value="Recommended">Recommended</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Key Highlights
            </label>
            <textarea
              rows={2}
              value={keyHighlights}
              onChange={(e) => setKeyHighlights(e.target.value)}
              placeholder="Fast onboarding, native integrations, included seat tier..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Risk Flags
            </label>
            <textarea
              rows={2}
              value={riskFlags}
              onChange={(e) => setRiskFlags(e.target.value)}
              placeholder="Renewal uplift cap missing, paid API add-ons, auto-renewal window..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Manager Notes
            </label>
            <textarea
              rows={2}
              value={managerNotes}
              onChange={(e) => setManagerNotes(e.target.value)}
              placeholder="Internal procurement notes, legal status, stakeholder feedback..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialQuote ? 'Save Changes' : 'Add Quote'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
