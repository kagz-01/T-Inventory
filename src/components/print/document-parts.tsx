import { formatCurrency, formatDate } from "@/lib/format";

export type OrgIdentity = {
  legalName: string;
  tradingName?: string | null;
  taxPin: string;
  addressLine: string;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  vatRegistered?: boolean;
};

// The brand asset is a wordmark (2059x398, roughly 5:1), not a square icon, so
// it is rendered at natural aspect and height rather than in a square box — a
// square crop would shrink the lettering to nothing.
export const RECEIPT_LOGO_SRC = "/logo/receipt-logo.png";

// Placeholder until the real KRA PIN is supplied. A tax invoice without a valid
// PIN is not a valid tax invoice, so this is deliberately obviously fake rather
// than plausibly wrong — it must not be shipped unnoticed.
export const DUMMY_ORG: OrgIdentity = {
  legalName: "Touchline Branding & Signage Ltd",
  tradingName: "Touchline",
  taxPin: "P000000000X",
  addressLine: "Industrial Area, Nairobi, Kenya",
  phone: "+254 700 000 000",
  email: "accounts@touchlineltd.co.ke",
  website: "touchlineltd.co.ke",
  logoUrl: RECEIPT_LOGO_SRC,
  vatRegistered: true,
};

export type DocumentParty = {
  name: string;
  contactName?: string | null;
  address?: string | null;
  phone?: string | null;
  taxPin?: string | null;
};

// A4 with the browser's default margins removed so the sheet has predictable
// geometry; padding is applied inside the sheet instead.
export function PrintableSheet({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="printable-sheet bg-white text-slate-900 shadow-sm print:shadow-none">
      {/* Sampled from the wordmark's ring, so the sheet carries the same gold. */}
      <div className="h-1.5 w-full bg-[#D9A521] print:h-1.5" />
      <div className={className}>{children}</div>
    </div>
  );
}

export function DocumentHeader({
  org,
  title,
  documentNumber,
  documentDate,
  accentLabel,
}: {
  org: OrgIdentity;
  title: string;
  documentNumber: string;
  documentDate: string;
  accentLabel?: string | null;
}) {
  return (
    <header className="border-b-2 border-slate-900 pb-4">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          {org.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={org.logoUrl}
              alt={org.legalName}
              className="h-11 w-auto max-w-[280px] object-contain object-left"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
              {(org.tradingName || org.legalName).slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>

        <div className="shrink-0 text-right">
          {accentLabel && (
            <span className="mb-2 inline-block rounded-sm bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
              {accentLabel}
            </span>
          )}
          <h1 className="text-2xl font-bold uppercase tracking-tight">{title}</h1>
          <dl className="mt-2 space-y-0.5 text-[11px]">
            <div className="flex justify-end gap-2">
              <dt className="text-slate-500">No.</dt>
              <dd className="font-mono font-semibold">{documentNumber}</dd>
            </div>
            <div className="flex justify-end gap-2">
              <dt className="text-slate-500">Date</dt>
              <dd className="font-semibold">{formatDate(documentDate)}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Legal identity sits below the wordmark: the mark carries the brand,
          these lines carry what makes the document a valid tax invoice. */}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-t border-slate-200 pt-2.5">
        <div className="text-[11px] leading-relaxed">
          <p className="font-semibold">
            {org.legalName}
            {org.tradingName && org.tradingName !== org.legalName && (
              <span className="font-normal text-slate-500"> (t/a {org.tradingName})</span>
            )}
          </p>
          <p className="text-slate-600">
            {org.addressLine}
            {org.phone && <> · {org.phone}</>}
            {org.email && <> · {org.email}</>}
          </p>
        </div>
        <p className="shrink-0 text-[11px] font-bold">
          KRA PIN: <span className="font-mono">{org.taxPin}</span>
        </p>
      </div>
    </header>
  );
}

export function PartyBlock({
  label,
  party,
}: {
  label: string;
  party: DocumentParty;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-sm font-bold">{party.name}</p>
      {party.contactName && <p className="text-[11px] text-slate-600">Attn: {party.contactName}</p>}
      {party.address && <p className="text-[11px] text-slate-600">{party.address}</p>}
      <div className="mt-0.5 flex gap-4 text-[11px] text-slate-600">
        {party.phone && <span>{party.phone}</span>}
        {party.taxPin && <span>PIN: {party.taxPin}</span>}
      </div>
    </div>
  );
}

export type LineRow = {
  description: string;
  detail?: string | null;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export function LineItemsTable({ lines }: { lines: LineRow[] }) {
  return (
    <table className="mt-5 w-full border-collapse text-[11px]">
      <thead>
        <tr className="border-y border-slate-900 text-left">
          <th className="py-1.5 pr-2 font-bold uppercase tracking-wide">Description</th>
          <th className="py-1.5 px-2 text-right font-bold uppercase tracking-wide">Qty</th>
          <th className="py-1.5 px-2 text-right font-bold uppercase tracking-wide">Unit Price</th>
          <th className="py-1.5 pl-2 text-right font-bold uppercase tracking-wide">Amount</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line, i) => (
          <tr key={i} className="border-b border-slate-200 align-top">
            <td className="py-2 pr-2">
              <span className="font-medium">{line.description}</span>
              {line.detail && (
                <span className="block text-[10px] text-slate-500">{line.detail}</span>
              )}
            </td>
            <td className="py-2 px-2 text-right font-mono">{line.quantity}</td>
            <td className="py-2 px-2 text-right font-mono">{formatCurrency(line.unitPrice)}</td>
            <td className="py-2 pl-2 text-right font-mono font-semibold">
              {formatCurrency(line.amount)}
            </td>
          </tr>
        ))}
        {lines.length === 0 && (
          <tr>
            <td colSpan={4} className="py-3 text-center text-slate-500">
              No items recorded.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

export function TotalsBlock({
  rows,
  grandTotalLabel,
  grandTotal,
  currency,
}: {
  rows: { label: string; value: string; emphasis?: boolean }[];
  grandTotalLabel: string;
  grandTotal: number;
  currency: string;
}) {
  return (
    <div className="ml-auto mt-3 w-full max-w-xs">
      <dl className="space-y-1 text-[11px]">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4">
            <dt className={row.emphasis ? "font-bold" : "text-slate-600"}>{row.label}</dt>
            <dd className="font-mono font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 flex items-baseline justify-between gap-4 border-t-2 border-slate-900 pt-2">
        <span className="text-xs font-bold uppercase tracking-wide">{grandTotalLabel}</span>
        <span className="text-lg font-bold font-mono">{formatCurrency(grandTotal, currency)}</span>
      </div>
    </div>
  );
}

export function SignatureFooter({
  org,
  acknowledgement,
}: {
  org: OrgIdentity;
  acknowledgement?: string | null;
}) {
  return (
    <footer className="mt-8 border-t border-slate-300 pt-3 text-[10px] text-slate-600">
      {acknowledgement && (
        <p className="mb-4 max-w-lg text-[10px] leading-relaxed">{acknowledgement}</p>
      )}
      <div className="flex items-end justify-between gap-8">
        <div className="flex-1">
          <p className="font-semibold text-slate-900">For {org.legalName}</p>
          <div className="mt-8 h-px w-56 bg-slate-400" />
          <p className="mt-1">Authorised signature</p>
        </div>
        <div className="flex-1 text-right">
          <div className="ml-auto h-px w-56 bg-slate-400" />
          <p className="mt-1">Customer signature / date</p>
        </div>
      </div>
    </footer>
  );
}