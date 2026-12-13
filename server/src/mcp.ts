import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createQuote,
  listDeals,
  listQuotes,
  NotFoundError,
  updateQuote,
} from './services/quoteService.js';

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: 'quotevault-mcp',
    version: '1.0.0',
  });

  server.registerTool(
    'list_deals',
    {
      title: 'List Active Procurement Deals',
      description: 'Lists all active procurement deal boards (id, title, department, budget_cap).',
    },
    async () => {
      const deals = listDeals();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                deals: deals.map((d) => ({
                  id: d.id,
                  title: d.title,
                  department: d.department,
                  budget_cap: d.budget_cap,
                })),
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    'add_vendor_quote',
    {
      title: 'Add Vendor Quote',
      description:
        'Adds a new vendor quote to a procurement deal board and calculates its 1st-year Total Cost of Ownership (first_year_tco = upfront_cost + monthly_cost * 12).',
      inputSchema: {
        deal_id: z
          .string()
          .trim()
          .min(1)
          .optional()
          .default('q1-crm')
          .describe("Target deal board ID (defaults to 'q1-crm')."),
        vendor_name: z.string().trim().min(1).describe('Name of the software/service vendor.'),
        plan_tier: z.string().trim().min(1).describe('Plan or license tier (e.g., "Enterprise (15 Seats)").'),
        upfront_cost: z.number().min(0).describe('One-time implementation or setup fee in USD.'),
        monthly_cost: z.number().min(0).describe('Recurring monthly subscription cost in USD.'),
        billing_cycle: z
          .string()
          .trim()
          .min(1)
          .optional()
          .default('Annual')
          .describe("Billing frequency (e.g., 'Annual', 'Monthly')."),
        contract_months: z
          .number()
          .int()
          .min(1)
          .optional()
          .default(12)
          .describe('Contract term length in months (defaults to 12).'),
        key_highlights: z.string().describe('Key selling points, inclusions, or strengths of the quote.'),
        risk_flags: z.string().describe('Contractual risks, renewal uplifts, hidden fees, or missing items.'),
        manager_notes: z
          .string()
          .optional()
          .default('')
          .describe('Optional internal procurement or finance manager notes.'),
        status: z
          .enum(['Under Review', 'Recommended', 'Rejected'])
          .optional()
          .default('Under Review')
          .describe("Quote evaluation status ('Under Review', 'Recommended', or 'Rejected')."),
      },
    },
    async (args) => {
      try {
        const quote = createQuote(args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ quote }, null, 2),
            },
          ],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create vendor quote.';
        return {
          isError: true,
          content: [{ type: 'text', text: message }],
        };
      }
    }
  );

  server.registerTool(
    'list_vendor_quotes',
    {
      title: 'List Vendor Quotes',
      description:
        'Lists all vendor quotes (optionally filtered by deal_id), each enriched with calculated first_year_tco.',
      inputSchema: {
        deal_id: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe('Optional deal board ID to filter quotes (e.g., "q1-crm").'),
      },
    },
    async (args) => {
      const quotes = listQuotes(args.deal_id);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ count: quotes.length, quotes }, null, 2),
          },
        ],
      };
    }
  );

  server.registerTool(
    'update_vendor_quote',
    {
      title: 'Update Vendor Quote',
      description:
        'Updates an existing vendor quote matched by id or case-insensitive vendor_name. Allows updating pricing, terms, highlights, risk_flags, manager_notes, or status.',
      inputSchema: {
        id: z.string().trim().min(1).optional().describe('Exact quote ID (e.g., "qt-1a2b3c4d").'),
        vendor_name: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe('Case-insensitive vendor name to match if id is not supplied.'),
        deal_id: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe('Optional deal ID to narrow vendor_name lookup.'),
        upfront_cost: z.number().min(0).optional().describe('Updated one-time upfront cost in USD.'),
        monthly_cost: z.number().min(0).optional().describe('Updated monthly cost in USD.'),
        plan_tier: z.string().trim().min(1).optional().describe('Updated plan tier.'),
        billing_cycle: z.string().trim().min(1).optional().describe('Updated billing cycle.'),
        contract_months: z.number().int().min(1).optional().describe('Updated contract duration in months.'),
        key_highlights: z.string().optional().describe('Updated key highlights.'),
        risk_flags: z.string().optional().describe('Updated risk flags.'),
        manager_notes: z.string().optional().describe('Updated manager notes.'),
        status: z
          .enum(['Under Review', 'Recommended', 'Rejected'])
          .optional()
          .describe("Updated status ('Under Review', 'Recommended', or 'Rejected')."),
      },
    },
    async (args) => {
      if (!args.id && !args.vendor_name) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Please provide either "id" or "vendor_name" to identify the quote to update.',
            },
          ],
        };
      }

      try {
        const updated = updateQuote(
          {
            id: args.id,
            vendor_name: args.vendor_name,
            deal_id: args.deal_id,
          },
          {
            upfront_cost: args.upfront_cost,
            monthly_cost: args.monthly_cost,
            plan_tier: args.plan_tier,
            billing_cycle: args.billing_cycle,
            contract_months: args.contract_months,
            key_highlights: args.key_highlights,
            risk_flags: args.risk_flags,
            manager_notes: args.manager_notes,
            status: args.status,
          }
        );

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ quote: updated }, null, 2),
            },
          ],
        };
      } catch (err) {
        const message =
          err instanceof NotFoundError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Failed to update vendor quote.';
        return {
          isError: true,
          content: [{ type: 'text', text: message }],
        };
      }
    }
  );

  return server;
}

export async function handleMcpPost(req: Request, res: Response): Promise<void> {
  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    enableDnsRebindingProtection: false,
  });

  res.on('close', () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error('Error handling MCP request:', error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      });
    }
  }
}

export function handleMcpMethodNotAllowed(_req: Request, res: Response): void {
  res.status(405).json({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Method not allowed. Use POST /mcp for stateless Streamable HTTP MCP requests.',
    },
    id: null,
  });
}
