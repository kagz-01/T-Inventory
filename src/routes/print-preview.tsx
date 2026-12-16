"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { InvoiceDocument, ReceiptDocument, JobRecordDocument } from "@/components/print/documents";
import { DUMMY_ORG, type DocumentParty } from "@/components/print/document-parts";
import { buildCustomerInvoice, buildInternalJobRecord } from "@/lib/jobCosting";

// Layout proof for the printable documents, using a realistic Family Bank job.
// Exists so the format can be agreed before it is wired to live records — the
// KRA PIN below is a placeholder and must be replaced before any of this is
// issued to a real customer.

const customer: DocumentParty = {
  name: "Family Bank",
  contactName: "Branch Manager",
  address: "Riverside Drive, Nairobi",
  phone: "+254 722 000 111",
  taxPin: "P000111222Y",
};

const previewInvoice = buildCustomerInvoice({
  documentNumber: "INV-2026-0148",
  customerName: customer.name,
  jobTitle: "Riverside Drive branch signage",
  issuedOn: "2026-10-06",
  dueOn: "2026-10-20",
  deliveryAddress: "Riverside Drive branch, Nairobi",
  vatRate: 16,
  itemLines: [
    { description: "Illuminated fascia logo", quantity: 1, unitPrice: 285000 },
    { description: "Backlit reception lettering, brushed gold", quantity: 1, unitPrice: 168000 },
    { description: "Vinyl window decal, full wrap", quantity: 3, unitPrice: 42000 },
    { description: "Mounting hardware and electrical fittings", quantity: 1, unitPrice: 38000 },
  ],
  billedCharges: [
    { description: "Site survey and installation", amount: 45000, treatment: "BILLED" },
  ],
});

const previewRecord = buildInternalJobRecord({
  documentNumber: "REC-2026-0148",
  jobTitle: "Riverside Drive branch signage",
  customerName: customer.name,
  costedOn: "2026-10-06",
  quotedAmount: previewInvoice.total,
  materials: [
    { description: "Acrylic 6mm cast, 2400x1200", quantityUsed: 4, unitCost: 28000 },
    { description: "Aluminium composite panel", quantityUsed: 6, unitCost: 12500 },
    { description: "LED module, 12V 3000K", quantityUsed: 180, unitCost: 420 },
    { description: "Brushed gold vinyl roll", quantityUsed: 2, unitCost: 16500 },
    { description: "Standoff bolts and fixings", quantityUsed: 1, unitCost: 14500 },
  ],
  labour: [
    { workedOn: "2026-10-02", hours: 7, hourlyRate: 1800, userName: "Joseph M.", description: "Fascia template and cut" },
    { workedOn: "2026-10-02", hours: 4, hourlyRate: 1200, userName: "Kevin O.", description: "Acrylic prep" },
    { workedOn: "2026-10-03", hours: 8, hourlyRate: 1800, userName: "Joseph M.", description: "Letter assembly, LED wiring" },
    { workedOn: "2026-10-05", hours: 6, hourlyRate: 2500, userName: "Peter K.", description: "Site installation" },
  ],
  subcontract: [
    { description: "Screen print — branch manifest stickers", amount: 38000 },
  ],
});

type Tab = "invoice" | "receipt" | "record";

function DocumentPreviewPage() {
  const [tab, setTab] = useState<Tab>("invoice");

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-6 flex max-w-[210mm] flex-wrap items-center justify-between gap-4 px-4">
        <div>
          <h1 className="text-lg font-bold">Document format preview</h1>
          <p className="text-sm text-slate-600">
            Layout proof using sample data. KRA PIN is a placeholder — replace before issuing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-300 bg-white p-0.5">
            {(
              [
                ["invoice", "Invoice"],
                ["receipt", "Receipt"],
                ["record", "Job record"],
              ] as [Tab, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  tab === value ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>
      </div>

      <div className="px-4">
        {tab === "invoice" && (
          <InvoiceDocument
            org={DUMMY_ORG}
            customer={customer}
            invoice={previewInvoice}
            notes="Delivery within 14 days of order confirmation. Quotation valid for 30 days."
          />
        )}

        {tab === "receipt" && (
          <ReceiptDocument
            org={DUMMY_ORG}
            customer={customer}
            receiptNumber="RCP-2026-0311"
            receiptDate="2026-10-06"
            amountReceived={250000}
            paymentMethod="Bank transfer"
            referenceNumber="SLF1K2J3H4G5"
            invoiceReference="INV-2026-0148"
            amountDue={previewInvoice.total - 250000}
            currency="KES"
          />
        )}

        {tab === "record" && (
          <JobRecordDocument
            org={DUMMY_ORG}
            customer={customer}
            record={previewRecord}
            preparedBy="The Boss"
          />
        )}
      </div>
    </div>
  );
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/print-preview")({
  component: DocumentPreviewPage,
});
