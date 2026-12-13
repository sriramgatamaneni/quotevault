import { Layers } from 'lucide-react';

interface QuoteVaultLogoProps {
  subtitle?: string;
}

export function QuoteVaultLogo({ subtitle }: QuoteVaultLogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
        <Layers className="h-5 w-5" />
      </div>
      <div>
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold tracking-tight text-slate-900">QuoteVault</span>
          <span className="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-flex">
            MCP Server Ready
          </span>
        </div>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}
