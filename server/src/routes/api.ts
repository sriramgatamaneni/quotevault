import { Router } from 'express';
import { z } from 'zod';
import {
  ConflictError,
  createDeal,
  createQuote,
  deleteQuote,
  getDealApproval,
  getDealById,
  listDeals,
  listQuotes,
  NotFoundError,
  saveDealApproval,
  updateDeal,
  updateQuote,
  ValidationError,
} from '../services/quoteService.js';

export const apiRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const nonNegativeCost = (label: string) =>
  z.preprocess(
    (val) => (val === '' || val === null ? Number.NaN : val),
    z.coerce
      .number({ invalid_type_error: `${label} must be a valid number.` })
      .finite(`${label} must be a valid number.`)
      .min(0, `${label} cannot be negative.`)
  );

const positiveBudget = z.preprocess(
  (val) => (val === '' || val === null ? Number.NaN : val),
  z.coerce
    .number({ invalid_type_error: 'Budget cap must be a valid number.' })
    .finite('Budget cap must be a valid number.')
    .positive('Budget cap must be greater than zero.')
);

const createDealSchema = z.object({
  title: z.string().trim().min(2, 'Deal title must be at least 2 characters.'),
  department: z.string().trim().min(2, 'Department must be at least 2 characters.'),
  budget_cap: positiveBudget,
});

const updateDealSchema = z
  .object({
    title: z.string().trim().min(2, 'Deal title must be at least 2 characters.').optional(),
    department: z.string().trim().min(2, 'Department must be at least 2 characters.').optional(),
    budget_cap: positiveBudget.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined || data.department !== undefined || data.budget_cap !== undefined,
    { message: 'Please provide at least one field to update.' }
  );

const quoteStatusEnum = z.enum(['Under Review', 'Recommended', 'Rejected']);

const createQuoteSchema = z.object({
  deal_id: z.string().trim().min(1).optional().default('q1-crm'),
  vendor_name: z.string().trim().min(1, 'Vendor name is required.'),
  plan_tier: z.string().trim().min(1, 'Plan tier is required.'),
  upfront_cost: nonNegativeCost('Upfront cost').default(0),
  monthly_cost: nonNegativeCost('Monthly cost').default(0),
  billing_cycle: z.string().trim().min(1).optional().default('Annual'),
  contract_months: z.coerce.number().int().min(1, 'Contract months must be at least 1.').optional().default(12),
  key_highlights: z.string().optional().default(''),
  risk_flags: z.string().optional().default(''),
  manager_notes: z.string().optional().default(''),
  status: quoteStatusEnum.optional().default('Under Review'),
});

const updateQuoteSchema = z.object({
  vendor_name: z.string().trim().min(1, 'Vendor name cannot be empty.').optional(),
  plan_tier: z.string().trim().min(1, 'Plan tier cannot be empty.').optional(),
  upfront_cost: nonNegativeCost('Upfront cost').optional(),
  monthly_cost: nonNegativeCost('Monthly cost').optional(),
  billing_cycle: z.string().trim().min(1, 'Billing cycle cannot be empty.').optional(),
  contract_months: z.coerce.number().int().min(1, 'Contract months must be at least 1.').optional(),
  key_highlights: z.string().optional(),
  risk_flags: z.string().optional(),
  manager_notes: z.string().optional(),
  status: quoteStatusEnum.optional(),
});

const approvalSchema = z.object({
  decision: z.enum(['Pending', 'Approved', 'Rejected'], {
    errorMap: () => ({ message: 'Decision must be Pending, Approved, or Rejected.' }),
  }),
  approver_name: z.string().trim().min(2, 'Approver name must be at least 2 characters.'),
  comment: z.string().trim().optional().default(''),
  vendor_name: z.string().trim().optional(),
});

function formatZodError(error: z.ZodError): string {
  return error.issues.map((issue) => issue.message).join(' ');
}

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'quotevault',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const { email, password } = parsed.data;
  if (email.toLowerCase() === 'demo@quotevault.io' && password === 'Demo1234!') {
    res.json({
      token: 'qv-demo-token-2026',
      user: {
        name: 'Alex Rivera',
        role: 'VP of Finance',
        email: 'demo@quotevault.io',
      },
    });
    return;
  }

  res.status(401).json({ error: 'Invalid email or password.' });
});

apiRouter.get('/deals', (_req, res) => {
  const deals = listDeals();
  res.json(deals);
});

apiRouter.post('/deals', (req, res) => {
  const parsed = createDealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const deal = createDeal(parsed.data);
    res.status(201).json(deal);
  } catch (err) {
    if (err instanceof ConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.put('/deals/:dealId', (req, res) => {
  const parsed = updateDealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const deal = updateDeal(req.params.dealId, parsed.data);
    res.json(deal);
  } catch (err) {
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    if (err instanceof ConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.get('/deals/:dealId/quotes', (req, res) => {
  const deal = getDealById(req.params.dealId);
  if (!deal) {
    res.status(404).json({ error: `Deal "${req.params.dealId}" not found.` });
    return;
  }

  const quotes = listQuotes(deal.id);
  const approval = getDealApproval(deal.id);
  res.json({ deal, quotes, approval });
});

apiRouter.get('/deals/:dealId/approval', (req, res) => {
  try {
    const approval = getDealApproval(req.params.dealId);
    res.json({ deal_id: req.params.dealId, approval });
  } catch (err) {
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.post('/deals/:dealId/approval', (req, res) => {
  const parsed = approvalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const approval = saveDealApproval(req.params.dealId, parsed.data);
    res.status(201).json({ approval });
  } catch (err) {
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.post('/quotes', (req, res) => {
  const parsed = createQuoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const quote = createQuote(parsed.data);
    res.status(201).json(quote);
  } catch (err) {
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.put('/quotes/:id', (req, res) => {
  const parsed = updateQuoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const quote = updateQuote({ id: req.params.id }, parsed.data);
    res.json(quote);
  } catch (err) {
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.delete('/quotes/:id', (req, res) => {
  const deleted = deleteQuote(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: `Quote "${req.params.id}" not found.` });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
});
