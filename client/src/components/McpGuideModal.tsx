import { useState } from 'react';
import { Check, Copy, Plug, Sparkles, X } from 'lucide-react';

interface McpGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function McpGuideModal({ isOpen, onClose }: McpGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const mcpUrl = `${window.location.origin}/mcp`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permissions are blocked
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Plug className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Connect Claude via Remote MCP</h2>
              <p className="text-xs text-slate-500">
                Zero AI inside QuoteVault — your Claude subscription does all document extraction.
              </p>
            </div>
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

        <div className="space-y-5 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Remote MCP Server URL (Stateless Streamable HTTP)
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800">
                {mcpUrl}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy URL'}
              </button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              3-Step Claude Connection Guide
            </h3>
            <ol className="space-y-2.5 text-sm text-slate-700">
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  1
                </span>
                <span>
                  Open <strong>Claude</strong> → <strong>Settings → Connectors</strong> (or Custom Connectors) and click <strong>Add custom connector</strong>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  2
                </span>
                <span>
                  Name it <strong>QuoteVault</strong>, paste the MCP URL above, and save (no OAuth or API key required).
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  3
                </span>
                <span>
                  Upload a vendor PDF quote or email in Claude and ask it to add or update the quote in QuoteVault — it appears here automatically within 4 seconds.
                </span>
              </li>
            </ol>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Example Prompt for Claude
            </div>
            <p className="text-xs leading-relaxed text-indigo-950">
              “Extract the pricing, seat tier, renewal risks, and implementation fees from this vendor quote PDF and add it to the <strong>q1-crm</strong> deal board in QuoteVault.”
            </p>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600">
            <p className="font-semibold text-slate-700">Exposed MCP Tools:</p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="font-mono font-semibold text-indigo-700">list_deals</span>
                <p className="text-[11px] text-slate-500">List active deal boards &amp; budget caps</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="font-mono font-semibold text-indigo-700">add_vendor_quote</span>
                <p className="text-[11px] text-slate-500">Push parsed quote + auto-calc TCO</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="font-mono font-semibold text-indigo-700">list_vendor_quotes</span>
                <p className="text-[11px] text-slate-500">Inspect quotes &amp; TCOs on a board</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="font-mono font-semibold text-indigo-700">update_vendor_quote</span>
                <p className="text-[11px] text-slate-500">Update pricing, risks, or status</p>
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
