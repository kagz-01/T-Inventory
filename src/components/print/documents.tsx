import {
  DocumentHeader,
  LineItemsTable,
  PartyBlock,
  PrintableSheet,
  SignatureFooter,
  TotalsBlock,
  type DocumentParty,
  type OrgIdentity,
} from "@/components/print/document-parts";
import { formatCurrency, formatDate, numberToWords } from "@/lib/format";
import type { CustomerInvoice } from "@/lib/jobCosting";

export function InvoiceDocument({
  org,
  customer,
  invoice,
  purchaseOrderRef,
  notes,
}: {
  org: OrgIdentity;
  customer: DocumentParty;
  invoice: CustomerInvoice;
  purchaseOrderRef?: string | null;
  notes?: string | null;
}) {
  const totalRows = [{ label: "Subtotal", value: formatCurrency(invoice.subtotal) }];
  if (org.vatRegistered && invoice.vatRate > 0) {
    totalRows.push({
      label: `VAT @ ${invoice.vatRate}%`,
      value: formatCurrency(invoice.vatAmount),
    });
  }

  return (
    <PrintableSheet className="p-8">
      <DocumentHeader
        org={org}
        title="Invoice"
        accentLabel={org.vatRegistered ? "VAT Registered" : null}
        documentNumber={invoice.documentNumber}
        documentDate={invoice.issuedOn}
      />

      <section className="mt-5 grid grid-cols-2 gap-8">
        <PartyBlock label="Bill To" party={customer} />
        <dl className="space-y-1 text-[11px]">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Invoice date</dt>
            <dd className="font-semibold">{formatDate(invoice.issuedOn)}</dd>
          </div>
          {invoice.dueOn && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Due date</dt>
              <dd className="font-semibold">{formatDate(invoice.dueOn)}</dd>
            </div>
          )}
          {purchaseOrderRef && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Your PO ref</dt>
              <dd className="font-mono">{purchaseOrderRef}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Job</dt>
            <dd className="font-semibold">{invoice.jobTitle}</dd>
          </div>
          {invoice.deliveryAddress && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Delivery</dt>
              <dd className="max-w-[60%] text-right">{invoice.deliveryAddress}</dd>
            </div>
          )}
        </dl>
      </section>

      <LineItemsTable lines={invoice.lines} />

      <TotalsBlock
        rows={totalRows}
        grandTotalLabel="Amount Due"
        grandTotal={invoice.total}
        currency={org.vatRegistered ? "KES" : "KES"}
      />

      <p className="mt-2 text-right text-[10px] text-slate-600">
        Amount in words:{" "}
        <span className="italic">{numberToWords(invoice.total)}</span>
        <br />
        <span className="text-slate-500">
          VAT-inclusive total. VAT is not income and is payable to the Kenya
          Revenue Authority.
        </span>
      </p>

      {notes && <p className="mt-4 text-[11px] leading-relaxed">{notes}</p>}

      <SignatureFooter
        org={org}
        acknowledgement={
          "Goods and services once delivered remain the property of the supplier until paid for in full. " +
          "Interest may apply to overdue amounts."
        }
      />
    </PrintableSheet>
  );
}

export function ReceiptDocument({
  org,
  customer,
  receiptNumber,
  receiptDate,
  amountReceived,
  paymentMethod,
  referenceNumber,
  invoiceReference,
  amountDue,
  currency,
}: {
  org: OrgIdentity;
  customer: DocumentParty;
  receiptNumber: string;
  receiptDate: string;
  amountReceived: number;
  paymentMethod?: string | null;
  referenceNumber?: string | null;
  invoiceReference?: string | null;
  amountDue?: number | null;
  currency: string;
}) {
  const rows = [
    { label: "Invoice being settled", value: invoiceReference || "—" },
    { label: "Payment method", value: paymentMethod || "—" },
    { label: "Transaction reference", value: referenceNumber || "—" },
  ];
  if (referenceNumber) {
    rows.push({ label: "Payment date", value: formatDate(receiptDate) });
  }

  return (
    <PrintableSheet className="p-8">
      <DocumentHeader
        org={org}
        title="Receipt"
        documentNumber={receiptNumber}
        documentDate={receiptDate}
      />

      <section className="mt-5 grid grid-cols-2 gap-8">
        <PartyBlock label="Received From" party={customer} />
        <div className="rounded-md border border-slate-300 p-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Amount Received
          </p>
          <p className="mt-1 text-2xl font-bold font-mono">
            {formatCurrency(amountReceived, currency)}
          </p>
          <p className="mt-1 text-[10px] italic text-slate-600">
            {numberToWords(amountReceived)}
          </p>
        </div>
      </section>

      <dl className="mt-5 space-y-1 border-y border-slate-200 py-3 text-[11px]">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4">
            <dt className="text-slate-500">{row.label}</dt>
            <dd className="font-mono font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>

      {typeof amountDue === "number" && (
        <div className="mt-3 flex items-baseline justify-between gap-4 text-[11px]">
          <span className="font-semibold uppercase tracking-wide">
            {amountDue > 0 ? "Balance still outstanding" : "Balance settled in full"}
          </span>
          <span
            className={`font-mono ${amountDue > 0 ? "text-red-700" : "text-emerald-700"}`}
          >
            {amountDue > 0 ? formatCurrency(amountDue, currency) : "NIL"}
          </span>
        </div>
      )}

      <SignatureFooter
        org={org}
        acknowledgement="This receipt is issued on receipt of the amount stated above and is valid only when signed and stamped."
      />
    </PrintableSheet>
  );
}

// Internal only. Carries cost and margin, so it is never shown to a customer
// and is watermarked to make that obvious if it is ever left on a shared desk.
export function JobRecordDocument({
  org,
  customer,
  record,
  preparedBy,
}: {
  org: OrgIdentity;
  customer: DocumentParty;
  record: import("@/lib/jobCosting").InternalJobRecord;
  preparedBy?: string | null;
}) {
  const t = record.totals;

  return (
    <div className="relative">
      <PrintableSheet className="p-8">
        <DocumentHeader
          org={org}
          title="Job Cost Record"
          accentLabel="Internal — do not issue to customer"
          documentNumber={record.documentNumber}
          documentDate={record.costedOn}
        />

        <section className="mt-5 grid grid-cols-2 gap-8">
          <PartyBlock label="Customer" party={customer} />
          <dl className="space-y-1 text-[11px]">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Job</dt>
              <dd className="font-semibold">{record.jobTitle}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Costed on</dt>
              <dd className="font-semibold">{formatDate(record.costedOn)}</dd>
            </div>
            {preparedBy && (
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Prepared by</dt>
                <dd className="font-semibold">{preparedBy}</dd>
              </div>
            )}
          </dl>
        </section>

        <h2 className="mt-6 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          Material consumed
        </h2>
        <table className="mt-1.5 w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-y border-slate-300 text-left text-slate-500">
              <th className="py-1 pr-2 font-semibold">Item</th>
              <th className="py-1 px-2 text-right font-semibold">Qty</th>
              <th className="py-1 px-2 text-right font-semibold">Unit cost</th>
              <th className="py-1 pl-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {record.materialLines.map((line, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="py-1.5 pr-2">{line.description}</td>
                <td className="py-1.5 px-2 text-right font-mono">{line.quantity}</td>
                <td className="py-1.5 px-2 text-right font-mono">
                  {line.unitCost > 0 ? formatCurrency(line.unitCost) : "— uncosted —"}
                </td>
                <td className="py-1.5 pl-2 text-right font-mono font-semibold">
                  {line.amount > 0 ? formatCurrency(line.amount) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="mt-5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          Labour by day
        </h2>
        <table className="mt-1.5 w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-y border-slate-300 text-left text-slate-500">
              <th className="py-1 pr-2 font-semibold">Person</th>
              <th className="py-1 px-2 font-semibold">Day</th>
              <th className="py-1 px-2 font-semibold">Work</th>
              <th className="py-1 px-2 text-right font-semibold">Hours</th>
              <th className="py-1 px-2 text-right font-semibold">Rate</th>
              <th className="py-1 pl-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {record.labourLines.map((line, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="py-1.5 pr-2 font-medium">{line.person}</td>
                <td className="py-1.5 px-2">{formatDate(line.workedOn)}</td>
                <td className="py-1.5 px-2 text-slate-600">{line.description || "—"}</td>
                <td className="py-1.5 px-2 text-right font-mono">{line.hours}</td>
                <td className="py-1.5 px-2 text-right font-mono">{formatCurrency(line.hourlyRate)}</td>
                <td className="py-1.5 pl-2 text-right font-mono font-semibold">
                  {formatCurrency(line.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {record.subcontractLines.length > 0 && (
          <>
            <h2 className="mt-5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Subcontracted work
            </h2>
            <dl className="mt-1.5 space-y-1 text-[11px]">
              {record.subcontractLines.map((line, i) => (
                <div key={i} className="flex justify-between gap-4 border-b border-slate-200 py-1">
                  <dt className="text-slate-600">{line.description}</dt>
                  <dd className="font-mono font-semibold">{formatCurrency(line.amount)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        <div className="mt-5 ml-auto w-full max-w-xs border-t-2 border-slate-900 pt-2">
          <dl className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <dt className="text-slate-600">Material</dt>
              <dd className="font-mono">{formatCurrency(t.materialCost)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Labour</dt>
              <dd className="font-mono">{formatCurrency(t.labourCost)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Subcontract</dt>
              <dd className="font-mono">{formatCurrency(t.subcontractCost)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-1 font-bold">
              <dt>Total cost</dt>
              <dd className="font-mono">{formatCurrency(t.totalJobCost)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Quoted to customer</dt>
              <dd className="font-mono">{formatCurrency(t.quotedAmount)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-1 font-bold">
              <dt>Gross margin</dt>
              <dd
                className={`font-mono ${t.grossMarginAmount < 0 ? "text-red-700" : "text-emerald-700"}`}
              >
                {formatCurrency(t.grossMarginAmount)} ({t.grossMarginPct}%)
              </dd>
            </div>
          </dl>
        </div>

        {record.uncostedMaterialLines > 0 && (
          <p className="mt-3 rounded border border-amber-500/40 bg-amber-50 px-2 py-1.5 text-[10px] text-amber-800">
            {record.uncostedMaterialLines} material line
            {record.uncostedMaterialLines === 1 ? "" : "s"} carry no cost. The margin above is
            overstated until {record.uncostedMaterialLines === 1 ? "it is" : "they are"} costed.
          </p>
        )}
      </PrintableSheet>
    </div>
  );
}