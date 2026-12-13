export type QuoteStatus = 'Under Review' | 'Recommended' | 'Rejected';

export interface User {
  name: string;
  role: string;
  email: string;
}

export interface Deal {
  id: string;
  title: string;
  department: string;
  budget_cap: number;
  created_at: string;
}

export interface Quote {
  id: string;
  deal_id: string;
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
  updated_at: string;
  first_year_tco: number;
}

export type ApprovalDecision = 'Pending' | 'Approved' | 'Rejected';

export interface DealApproval {
  id: string;
  deal_id: string;
  decision: ApprovalDecision;
  approver_name: string;
  comment: string;
  vendor_name: string;
  approved_at: string;
}

export interface DealQuotesResponse {
  deal: Deal;
  quotes: Quote[];
  approval: DealApproval | null;
}
