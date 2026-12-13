import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Deal } from '../types';

interface NewDealModalProps {
  isOpen: boolean;
  initialDeal?: Deal | null;
  existingDeals?: Deal[];
  onClose: () => void;
  onSubmit: (
    payload: { title: string; department: string; budget_cap: number },
    existingDealId?: string
  ) => Promise<void>;
}

export function NewDealModal({
  isOpen,
  initialDeal = null,
  existingDeals = [],
  onClose,
  onSubmit,
}: NewDealModalProps) {
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [budgetCap, setBudgetCap] = useState('25000');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initialDeal) {
      setTitle(initialDeal.title);
      setDepartment(initialDeal.department);
      setBudgetCap(String(initialDeal.budget_cap));
    } else {
      setTitle('');
      setDepartment('');
      setBudgetCap('25000');
    }
  }, [isOpen, initialDeal]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    const cleanDepartment = department.trim();

    if (cleanTitle.length < 2) {
      setError('Deal name must be at least 2 characters.');
      return;
    }
    if (cleanDepartment.length < 2) {
      setError('Department name must be at least 2 characters.');
      return;
    }

    const cap = Number(budgetCap);
    if (budgetCap.trim() === '' || Number.isNaN(cap) || cap <= 0) {
      setError('Annual budget cap must be greater than zero.');
      return;
    }

    const duplicate = existingDeals.find(
      (d) =>
        d.id !== initialDeal?.id &&
        d.title.trim().toLowerCase() === cleanTitle.toLowerCase() &&
        d.department.trim().toLowerCase() === cleanDepartment.toLowerCase()
    );
    if (duplicate) {
      setError(
        `A deal named "${cleanTitle}" already exists in the "${cleanDepartment}" department.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          title: cleanTitle,
          department: cleanDepartment,
          budget_cap: cap,
        },
        initialDeal?.id
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : initialDeal
            ? 'Failed to update deal board.'
            : 'Failed to create deal board.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {initialDeal ? 'Edit Deal Board' : 'Create New Deal Board'}
            </h2>
            <p className="text-xs text-slate-500">
              {initialDeal
                ? 'Update deal name, department, or annual budget cap without affecting quotes.'
                : 'Start a new procurement comparison board for vendor quotes.'}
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

        <form noValidate onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Deal Name *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q2 Cloud Security Suite"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Department *
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Information Security"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Annual Budget Cap (USD) *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={budgetCap}
              onChange={(e) => setBudgetCap(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting
                ? initialDeal
                  ? 'Saving...'
                  : 'Creating...'
                : initialDeal
                  ? 'Save Deal'
                  : 'Create Deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
