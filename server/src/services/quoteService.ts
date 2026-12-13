import crypto from 'node:crypto';
import { db } from '../db.js';
import type { ApprovalDecision, Deal, DealApproval, Quote, QuoteRow, QuoteStatus } from '../types.js';

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export function calculateFirstYearTco(upfrontCost: number, monthlyCost: number): number {
  return Math.round((upfrontCost + monthlyCost * 12) * 100) / 100;
}

function enrichQuote(row: QuoteRow): Quote {
  return {
    ...row,
    first_year_tco: calculateFirstYearTco(row.upfront_cost, row.monthly_cost),
  };
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `deal-${crypto.randomUUID().slice(0, 6)}`;
}

function assertUniqueDealInDepartment(title: string, department: string, excludeDealId?: string): void {
  const cleanTitle = title.trim();
  const cleanDepartment = department.trim();

  const existing = excludeDealId
    ? (db
        .prepare(
          `SELECT id FROM deals
           WHERE LOWER(TRIM(title)) = LOWER(?)
             AND LOWER(TRIM(department)) = LOWER(?)
             AND id != ?
           LIMIT 1`
        )
        .get(cleanTitle, cleanDepartment, excludeDealId) as { id: string } | undefined)
    : (db
        .prepare(
          `SELECT id FROM deals
           WHERE LOWER(TRIM(title)) = LOWER(?)
             AND LOWER(TRIM(department)) = LOWER(?)
           LIMIT 1`
        )
        .get(cleanTitle, cleanDepartment) as { id: string } | undefined);

  if (existing) {
    throw new ConflictError(
      `A deal named "${cleanTitle}" already exists in the "${cleanDepartment}" department.`
    );
  }
}

export function listDeals(): Deal[] {
  return db
    .prepare('SELECT id, title, department, budget_cap, created_at FROM deals ORDER BY created_at ASC')
    .all() as Deal[];
}

export function getDealById(dealId: string): Deal | null {
  const row = db
    .prepare('SELECT id, title, department, budget_cap, created_at FROM deals WHERE id = ?')
    .get(dealId) as Deal | undefined;
  return row ?? null;
}

export function createDeal(input: { title: string; department: string; budget_cap: number }): Deal {
  const cleanTitle = input.title.trim();
  const cleanDepartment = input.department.trim();
  assertUniqueDealInDepartment(cleanTitle, cleanDepartment);

  const baseSlug = slugify(cleanTitle);
  let candidateId = baseSlug;
  let counter = 2;

  const checkStmt = db.prepare('SELECT 1 FROM deals WHERE id = ?');
  while (checkStmt.get(candidateId)) {
    candidateId = `${baseSlug}-${counter}`;
    counter += 1;
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO deals (id, title, department, budget_cap, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(candidateId, cleanTitle, cleanDepartment, input.budget_cap, now);

  return {
    id: candidateId,
    title: cleanTitle,
    department: cleanDepartment,
    budget_cap: input.budget_cap,
    created_at: now,
  };
}

export function updateDeal(
  dealId: string,
  patch: { title?: string; department?: string; budget_cap?: number }
): Deal {
  const existing = getDealById(dealId);
  if (!existing) {
    throw new NotFoundError(`Deal "${dealId}" not found.`);
  }

  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  const nextDepartment = patch.department !== undefined ? patch.department.trim() : existing.department;
  const nextBudgetCap = patch.budget_cap !== undefined ? patch.budget_cap : existing.budget_cap;

  assertUniqueDealInDepartment(nextTitle, nextDepartment, existing.id);

  db.prepare(`
    UPDATE deals
    SET title = ?,
        department = ?,
        budget_cap = ?
    WHERE id = ?
  `).run(nextTitle, nextDepartment, nextBudgetCap, existing.id);

  return {
    ...existing,
    title: nextTitle,
    department: nextDepartment,
    budget_cap: nextBudgetCap,
  };
}

export function listQuotes(dealId?: string): Quote[] {
  const query = dealId
    ? `SELECT * FROM quotes WHERE deal_id = ?
       ORDER BY CASE status WHEN 'Recommended' THEN 0 WHEN 'Under Review' THEN 1 ELSE 2 END, updated_at DESC`
    : `SELECT * FROM quotes
       ORDER BY CASE status WHEN 'Recommended' THEN 0 WHEN 'Under Review' THEN 1 ELSE 2 END, updated_at DESC`;

  const rows = (dealId ? db.prepare(query).all(dealId) : db.prepare(query).all()) as QuoteRow[];
  return rows.map(enrichQuote);
}

export interface CreateQuoteInput {
  deal_id?: string;
  vendor_name: string;
  plan_tier: string;
  upfront_cost: number;
  monthly_cost: number;
  billing_cycle?: string;
  contract_months?: number;
  key_highlights?: string;
  risk_flags?: string;
  manager_notes?: string;
  status?: QuoteStatus;
}

export function createQuote(input: CreateQuoteInput): Quote {
  const dealId = input.deal_id?.trim() || 'q1-crm';
  const deal = getDealById(dealId);
  if (!deal) {
    throw new NotFoundError(`Deal "${dealId}" not found.`);
  }

  const id = `qt-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  const quote: QuoteRow = {
    id,
    deal_id: dealId,
    vendor_name: input.vendor_name.trim(),
    plan_tier: input.plan_tier.trim(),
    upfront_cost: input.upfront_cost,
    monthly_cost: input.monthly_cost,
    billing_cycle: input.billing_cycle?.trim() || 'Annual',
    contract_months: input.contract_months ?? 12,
    key_highlights: input.key_highlights?.trim() ?? '',
    risk_flags: input.risk_flags?.trim() ?? '',
    manager_notes: input.manager_notes?.trim() ?? '',
    status: input.status ?? 'Under Review',
    updated_at: now,
  };

  db.prepare(`
    INSERT INTO quotes (
      id, deal_id, vendor_name, plan_tier, upfront_cost, monthly_cost,
      billing_cycle, contract_months, key_highlights, risk_flags,
      manager_notes, status, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    quote.id,
    quote.deal_id,
    quote.vendor_name,
    quote.plan_tier,
    quote.upfront_cost,
    quote.monthly_cost,
    quote.billing_cycle,
    quote.contract_months,
    quote.key_highlights,
    quote.risk_flags,
    quote.manager_notes,
    quote.status,
    quote.updated_at
  );

  return enrichQuote(quote);
}

export interface UpdateQuoteInput {
  vendor_name?: string;
  plan_tier?: string;
  upfront_cost?: number;
  monthly_cost?: number;
  billing_cycle?: string;
  contract_months?: number;
  key_highlights?: string;
  risk_flags?: string;
  manager_notes?: string;
  status?: QuoteStatus;
}

export function findQuoteByIdOrVendor(
  identifier: { id?: string; vendor_name?: string; deal_id?: string }
): QuoteRow | null {
  if (identifier.id) {
    const row = db.prepare('SELECT * FROM quotes WHERE id = ?').get(identifier.id.trim()) as QuoteRow | undefined;
    return row ?? null;
  }

  if (identifier.vendor_name) {
    const trimmedName = identifier.vendor_name.trim();
    if (identifier.deal_id) {
      const scoped = db
        .prepare('SELECT * FROM quotes WHERE deal_id = ? AND LOWER(vendor_name) = LOWER(?) ORDER BY updated_at DESC LIMIT 1')
        .get(identifier.deal_id.trim(), trimmedName) as QuoteRow | undefined;
      if (scoped) return scoped;
    }

    const row = db
      .prepare('SELECT * FROM quotes WHERE LOWER(vendor_name) = LOWER(?) ORDER BY updated_at DESC LIMIT 1')
      .get(trimmedName) as QuoteRow | undefined;
    return row ?? null;
  }

  return null;
}

export function updateQuote(
  identifier: { id?: string; vendor_name?: string; deal_id?: string },
  patch: UpdateQuoteInput
): Quote {
  const existing = findQuoteByIdOrVendor(identifier);
  if (!existing) {
    const targetDesc = identifier.id
      ? `ID "${identifier.id}"`
      : `vendor "${identifier.vendor_name ?? ''}"`;
    throw new NotFoundError(`Quote with ${targetDesc} not found.`);
  }

  const now = new Date().toISOString();
  const updated: QuoteRow = {
    ...existing,
    vendor_name: patch.vendor_name !== undefined ? patch.vendor_name.trim() : existing.vendor_name,
    plan_tier: patch.plan_tier !== undefined ? patch.plan_tier.trim() : existing.plan_tier,
    upfront_cost: patch.upfront_cost !== undefined ? patch.upfront_cost : existing.upfront_cost,
    monthly_cost: patch.monthly_cost !== undefined ? patch.monthly_cost : existing.monthly_cost,
    billing_cycle: patch.billing_cycle !== undefined ? patch.billing_cycle.trim() : existing.billing_cycle,
    contract_months: patch.contract_months !== undefined ? patch.contract_months : existing.contract_months,
    key_highlights: patch.key_highlights !== undefined ? patch.key_highlights.trim() : existing.key_highlights,
    risk_flags: patch.risk_flags !== undefined ? patch.risk_flags.trim() : existing.risk_flags,
    manager_notes: patch.manager_notes !== undefined ? patch.manager_notes.trim() : existing.manager_notes,
    status: patch.status !== undefined ? patch.status : existing.status,
    updated_at: now,
  };

  db.prepare(`
    UPDATE quotes
    SET vendor_name = ?,
        plan_tier = ?,
        upfront_cost = ?,
        monthly_cost = ?,
        billing_cycle = ?,
        contract_months = ?,
        key_highlights = ?,
        risk_flags = ?,
        manager_notes = ?,
        status = ?,
        updated_at = ?
    WHERE id = ?
  `).run(
    updated.vendor_name,
    updated.plan_tier,
    updated.upfront_cost,
    updated.monthly_cost,
    updated.billing_cycle,
    updated.contract_months,
    updated.key_highlights,
    updated.risk_flags,
    updated.manager_notes,
    updated.status,
    updated.updated_at,
    existing.id
  );

  return enrichQuote(updated);
}

export function deleteQuote(id: string): boolean {
  const result = db.prepare('DELETE FROM quotes WHERE id = ?').run(id.trim());
  return result.changes > 0;
}

export function getDealApproval(dealId: string): DealApproval | null {
  const deal = getDealById(dealId);
  if (!deal) {
    throw new NotFoundError(`Deal "${dealId}" not found.`);
  }

  const row = db
    .prepare(
      'SELECT id, deal_id, decision, approver_name, comment, vendor_name, approved_at FROM deal_approvals WHERE deal_id = ?'
    )
    .get(dealId) as DealApproval | undefined;
  return row ?? null;
}

export function saveDealApproval(
  dealId: string,
  input: {
    decision: ApprovalDecision;
    approver_name: string;
    comment?: string;
    vendor_name?: string;
  }
): DealApproval {
  const deal = getDealById(dealId);
  if (!deal) {
    throw new NotFoundError(`Deal "${dealId}" not found.`);
  }

  const recommended = db
    .prepare(
      `SELECT vendor_name FROM quotes WHERE deal_id = ? AND status = 'Recommended' ORDER BY updated_at DESC LIMIT 1`
    )
    .get(dealId) as { vendor_name: string } | undefined;

  if (input.decision === 'Approved' && !recommended) {
    throw new ValidationError(
      'Approval is unavailable because no vendor quote on this deal is marked as Recommended.'
    );
  }

  const vendorName =
    input.decision === 'Approved'
      ? recommended?.vendor_name || ''
      : input.vendor_name?.trim() || recommended?.vendor_name || '';

  const id = `apr-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const approverName = input.approver_name.trim();
  const comment = input.comment?.trim() ?? '';

  db.prepare(`
    INSERT INTO deal_approvals (id, deal_id, decision, approver_name, comment, vendor_name, approved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(deal_id) DO UPDATE SET
      id = excluded.id,
      decision = excluded.decision,
      approver_name = excluded.approver_name,
      comment = excluded.comment,
      vendor_name = excluded.vendor_name,
      approved_at = excluded.approved_at
  `).run(id, dealId, input.decision, approverName, comment, vendorName, now);

  return {
    id,
    deal_id: dealId,
    decision: input.decision,
    approver_name: approverName,
    comment,
    vendor_name: vendorName,
    approved_at: now,
  };
}
