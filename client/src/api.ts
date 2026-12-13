import type { ApprovalDecision, Deal, DealApproval, DealQuotesResponse, Quote, QuoteStatus, User } from './types';

const TOKEN_KEY = 'qv_auth_token';
const USER_KEY = 'qv_auth_user';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

export async function login(email: string, password: string): Promise<{ token: string; user: User }> {
  return request<{ token: string; user: User }>('/api/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchDeals(): Promise<Deal[]> {
  return request<Deal[]>('/api/deals');
}

export async function createDeal(payload: {
  title: string;
  department: string;
  budget_cap: number;
}): Promise<Deal> {
  return request<Deal>('/api/deals', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateDeal(
  dealId: string,
  payload: {
    title: string;
    department: string;
    budget_cap: number;
  }
): Promise<Deal> {
  return request<Deal>(`/api/deals/${encodeURIComponent(dealId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchDealQuotes(dealId: string): Promise<DealQuotesResponse> {
  return request<DealQuotesResponse>(`/api/deals/${encodeURIComponent(dealId)}/quotes`);
}

export interface QuotePayload {
  deal_id?: string;
  vendor_name: string;
  plan_tier: string;
  upfront_cost: number;
  monthly_cost: number;
  billing_cycle: string;
  contract_months: number;
  key_highlights: string;
  risk_flags: string;
  manager_notes: string;
  status: QuoteStatus;
}

export async function createQuote(payload: QuotePayload): Promise<Quote> {
  return request<Quote>('/api/quotes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateQuote(id: string, payload: Partial<QuotePayload>): Promise<Quote> {
  return request<Quote>(`/api/quotes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteQuote(id: string): Promise<{ deleted: boolean; id: string }> {
  return request<{ deleted: boolean; id: string }>(`/api/quotes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchDealApproval(dealId: string): Promise<{ deal_id: string; approval: DealApproval | null }> {
  return request<{ deal_id: string; approval: DealApproval | null }>(
    `/api/deals/${encodeURIComponent(dealId)}/approval`
  );
}

export async function submitDealApproval(
  dealId: string,
  payload: {
    decision: ApprovalDecision;
    approver_name: string;
    comment: string;
    vendor_name?: string;
  }
): Promise<{ approval: DealApproval }> {
  return request<{ approval: DealApproval }>(
    `/api/deals/${encodeURIComponent(dealId)}/approval`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}
