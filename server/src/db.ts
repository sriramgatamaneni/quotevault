import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const rawDbPath = process.env.DB_PATH || './data/quotevault.db';
export const DB_PATH = path.resolve(rawDbPath);

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      department TEXT NOT NULL,
      budget_cap REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL DEFAULT 'q1-crm',
      vendor_name TEXT NOT NULL,
      plan_tier TEXT NOT NULL,
      upfront_cost REAL NOT NULL DEFAULT 0,
      monthly_cost REAL NOT NULL DEFAULT 0,
      billing_cycle TEXT NOT NULL DEFAULT 'Annual',
      contract_months INTEGER NOT NULL DEFAULT 12,
      key_highlights TEXT NOT NULL DEFAULT '',
      risk_flags TEXT NOT NULL DEFAULT '',
      manager_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Under Review' CHECK (status IN ('Under Review', 'Recommended', 'Rejected')),
      updated_at TEXT NOT NULL,
      FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS deal_approvals (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL UNIQUE,
      decision TEXT NOT NULL DEFAULT 'Pending' CHECK (decision IN ('Pending', 'Approved', 'Rejected')),
      approver_name TEXT NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      vendor_name TEXT NOT NULL DEFAULT '',
      approved_at TEXT NOT NULL,
      FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
    );
  `);

  const approvalColumns = db
    .prepare('PRAGMA table_info(deal_approvals)')
    .all() as Array<{ name: string }>;
  const hasDecisionCol = approvalColumns.some((col) => col.name === 'decision');
  if (!hasDecisionCol) {
    db.exec(
      "ALTER TABLE deal_approvals ADD COLUMN decision TEXT NOT NULL DEFAULT 'Pending';"
    );
  }

  const dealCountRow = db.prepare('SELECT COUNT(*) as count FROM deals').get() as { count: number };

  if (dealCountRow.count === 0) {
    const now = new Date().toISOString();

    const insertDeal = db.prepare(`
      INSERT INTO deals (id, title, department, budget_cap, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertQuote = db.prepare(`
      INSERT INTO quotes (
        id, deal_id, vendor_name, plan_tier, upfront_cost, monthly_cost,
        billing_cycle, contract_months, key_highlights, risk_flags,
        manager_notes, status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seed = db.transaction(() => {
      insertDeal.run(
        'q1-crm',
        'Q1 Sales CRM Upgrade',
        'Revenue Operations',
        15000,
        now
      );

      insertQuote.run(
        `qt-${crypto.randomUUID().slice(0, 8)}`,
        'q1-crm',
        'HubSpot Sales Pro',
        'Professional (15 Seats)',
        1200,
        850,
        'Annual',
        12,
        'Fast 2-week onboarding, native Slack alerts, automated sequences',
        '20% renewal price uplift cap missing in clause 4',
        'Strongest UI, waiting on legal review',
        'Under Review',
        now
      );

      insertQuote.run(
        `qt-${crypto.randomUUID().slice(0, 8)}`,
        'q1-crm',
        'Pipedrive Enterprise',
        'Enterprise (15 Seats)',
        0,
        690,
        'Annual',
        12,
        'Zero implementation fee, unlimited pipelines, dedicated rep',
        'Custom API webhooks require $99/mo add-on',
        'Best 1st-year TCO and fits well under $15k cap',
        'Recommended',
        now
      );
    });

    seed();
  }
}
