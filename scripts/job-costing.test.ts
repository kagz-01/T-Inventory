import assert from 'node:assert/strict';
import {
  computeJobCost,
  buildCustomerInvoice,
  buildInternalJobRecord,
  applyVat,
} from '../src/lib/jobCosting';

// --- VAT ----------------------------------------------------------------

const vat = applyVat(100000, 16);
assert.equal(vat.subtotal, 100000);
assert.equal(vat.vatRate, 16);
assert.equal(vat.vatAmount, 16000);
assert.equal(vat.total, 116000);
assert.equal(applyVat(100000, 0).total, 100000);
assert.equal(applyVat(0, 16).vatAmount, 0);
assert.ok(Number.isFinite(applyVat(Number.NaN, 16).total));
console.log('vat calculation ok');

// VAT is collected for the revenue authority, so it must never inflate the
// margin. A 100k job at 16% VAT is 16k VAT on top, and the business still
// earned the same margin — it just owes 16k.
const quoted = 500000;
const withVat = applyVat(quoted, 16);
const marginExVat = computeJobCost({
  quotedAmount: quoted,
  materials: [{ quantityUsed: 1, unitCost: 157000 }],
  labour: [],
  subcontract: [],
  charges: [],
});
assert.equal(withVat.total, 580000);
assert.equal(marginExVat.grossMarginAmount, quoted - 157000); // not 580000 - 157000
assert.notEqual(marginExVat.grossMarginAmount, withVat.total - 157000);
console.log('margin excludes vat ok');

// --- computeJobCost ----------------------------------------------------

const fullyCosted = computeJobCost({
  quotedAmount: 500000,
  materials: [
    { description: 'Acrylic 6mm', quantityUsed: 4, unitCost: 12000 },
    { description: 'LED module', quantityUsed: 40, unitCost: 850 },
  ],
  labour: [
    { workedOn: '2026-10-01', hours: 6, hourlyRate: 1500 },
    { workedOn: '2026-10-02', hours: 4, hourlyRate: 1500 },
  ],
  subcontract: [{ description: 'Screen print', amount: 60000 }],
  charges: [],
});

assert.equal(fullyCosted.materialCost, 4 * 12000 + 40 * 850); // 48000 + 34000
assert.equal(fullyCosted.labourCost, 15000);
assert.equal(fullyCosted.subcontractCost, 60000);
assert.equal(fullyCosted.totalJobCost, 82000 + 15000 + 60000);
assert.equal(fullyCosted.grossMarginAmount, 500000 - 157000);
assert.equal(fullyCosted.uncostedLines, 0);
assert.equal(fullyCosted.canClose, true);
console.log('job cost total ok');

// A material line with no cost snapshot blocks close — the margin would be
// flattered by exactly the missing amount.
const uncosted = computeJobCost({
  quotedAmount: 100000,
  materials: [{ description: 'Foamex', quantityUsed: 2, unitCost: null }],
  labour: [],
  subcontract: [],
  charges: [],
});
assert.equal(uncosted.uncostedLines, 1);
assert.equal(uncosted.canClose, false);
assert.equal(uncosted.materialCost, 0);
console.log('uncosted line blocks close ok');

// Only ABSORBED charges hit cost. BILLED is revenue, INTERNAL is neither.
const charges = computeJobCost({
  quotedAmount: 100000,
  materials: [],
  labour: [],
  subcontract: [],
  charges: [
    { description: 'Delivery', amount: 5000, treatment: 'BILLED' },
    { description: 'Site prep', amount: 3000, treatment: 'ABSORBED' },
    { description: 'Design time', amount: 2000, treatment: 'INTERNAL' },
  ],
});
assert.equal(charges.billedChargeTotal, 5000);
assert.equal(charges.absorbedChargeCost, 3000);
assert.equal(charges.totalJobCost, 3000); // INTERNAL contributes nothing
console.log('charge treatment ok');

// Labour typically dominates for fabricated signage — check it is not ignored.
const labourHeavy = computeJobCost({
  quotedAmount: 200000,
  materials: [{ quantityUsed: 1, unitCost: 5000 }],
  labour: [{ workedOn: '2026-10-01', hours: 40, hourlyRate: 2000 }],
  subcontract: [],
  charges: [],
});
assert.equal(labourHeavy.labourCost, 80000);
assert.ok(labourHeavy.labourCost > labourHeavy.materialCost);
assert.equal(labourHeavy.grossMarginAmount, 115000);
console.log('labour cost weighting ok');

// Losing money must show as a negative margin, not clamp to zero.
const loss = computeJobCost({
  quotedAmount: 50000,
  materials: [{ quantityUsed: 1, unitCost: 60000 }],
  labour: [],
  subcontract: [],
  charges: [],
});
assert.equal(loss.grossMarginAmount, -10000);
assert.ok(loss.grossMarginPct < 0);
console.log('negative margin ok');

// Hostile input must not produce NaN.
const hostile = computeJobCost({
  quotedAmount: null,
  materials: [{ quantityUsed: Number.NaN, unitCost: 10 }],
  labour: [{ workedOn: 'x', hours: Number.POSITIVE_INFINITY, hourlyRate: 10 }],
  subcontract: [],
  charges: [],
});
assert.ok(Number.isFinite(hostile.totalJobCost));
assert.equal(hostile.grossMarginPct, 0);
console.log('hostile input ok');

// --- customer invoice --------------------------------------------------

const invoice = buildCustomerInvoice({
  documentNumber: 'INV-001',
  customerName: 'Family Bank',
  jobTitle: 'Branch signage',
  issuedOn: '2026-10-06',
  vatRate: 16,
  itemLines: [{ description: 'Illuminated logo', quantity: 2, unitPrice: 250000 }],
  billedCharges: [
    { description: 'Installation', amount: 40000, treatment: 'BILLED' },
    { description: 'Our margin', amount: 999999, treatment: 'ABSORBED' },
    { description: 'Internal note', amount: 888888, treatment: 'INTERNAL' },
  ],
});

assert.equal(invoice.subtotal, 250000 * 2 + 40000);
assert.equal(invoice.vatRate, 16);
assert.equal(invoice.vatAmount, Math.round(invoice.subtotal * 0.16 * 100) / 100);
assert.equal(invoice.total, Math.round((invoice.subtotal + invoice.vatAmount) * 100) / 100);
assert.equal(invoice.lines.length, 2);

// The critical guarantee: no cost, margin or rate figure reaches the customer.
const serialised = JSON.stringify(invoice).toLowerCase();
for (const forbidden of [
  'unitcost',
  'materialcost',
  'labourcost',
  'labour',
  'subcontract',
  'margin',
  'grossmargin',
  'totaljobcost',
  'cost',
  'hourlyrate',
]) {
  assert.ok(!serialised.includes(forbidden), `invoice leaked "${forbidden}"`);
}
assert.ok(!serialised.includes('999999'));
assert.ok(!serialised.includes('888888'));
console.log('invoice carries no cost or margin ok');

// --- internal job record ------------------------------------------------

const record = buildInternalJobRecord({
  documentNumber: 'REC-001',
  jobTitle: 'Branch signage',
  customerName: 'Family Bank',
  costedOn: '2026-10-06',
  materials: [
    { description: 'Acrylic 6mm', quantityUsed: 4, unitCost: 12000 },
    { description: 'Uncosted item', quantityUsed: 1, unitCost: null },
  ],
  labour: [
    { workedOn: '2026-10-01', hours: 6, hourlyRate: 1500, userName: 'Joseph' },
  ],
  subcontract: [{ description: 'Screen print', amount: 60000 }],
  quotedAmount: 500000,
});

assert.equal(record.materialLines[0].amount, 48000);
assert.equal(record.labourLines[0].person, 'Joseph');
assert.equal(record.labourLines[0].amount, 9000);
assert.equal(record.uncostedMaterialLines, 1);
assert.equal(record.totals.canClose, false);
// The internal record is where cost and margin belong.
assert.ok(JSON.stringify(record).includes('totalJobCost'));
console.log('internal record ok');

console.log('job costing test passed');