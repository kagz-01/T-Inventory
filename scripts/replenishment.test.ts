import assert from 'node:assert/strict';
import {
  computeReplenishment,
  averageDailyUsage,
} from '../src/lib/replenishment';

const base = {
  stockOnHand: 10,
  averageDailyUsage: 0,
  leadTimeDays: 0,
  safetyStock: 0,
};

// Manual threshold stands when there is no burn rate to reason from.
// 9 sits below the threshold but inside the 25% warning band.
const manual = computeReplenishment({ ...base, stockOnHand: 9, reorderThreshold: 8 });
assert.equal(manual.reorderPoint, 8);
assert.equal(manual.usingManualThreshold, true);
assert.equal(manual.suggestedQuantity, 0);
assert.equal(manual.urgency, 'MONITOR');

// At or above the warning band the material is fine.
const manualOk = computeReplenishment({ ...base, stockOnHand: 10, reorderThreshold: 8 });
assert.equal(manualOk.urgency, 'OK');
console.log('manual threshold fallback ok');

// Reorder point is lead time demand plus safety stock.
const computed = computeReplenishment({
  stockOnHand: 40,
  averageDailyUsage: 2,
  leadTimeDays: 7,
  safetyStock: 5,
});
assert.equal(computed.reorderPoint, 19); // 2 * 7 + 5
assert.equal(computed.usingManualThreshold, false);
assert.equal(computed.daysOfCover, 20);
assert.equal(computed.urgency, 'OK'); // 40 > 19 * 1.25
console.log('reorder point calculation ok');

// Below the reorder point but not yet inside the lead window.
const soon = computeReplenishment({
  stockOnHand: 16,
  averageDailyUsage: 2,
  leadTimeDays: 7,
  safetyStock: 5,
});
assert.equal(soon.reorderPoint, 19);
assert.equal(soon.suggestedQuantity, 3);
assert.equal(soon.urgency, 'SOON');
console.log('below reorder point ok');

// Inside the lead window is CRITICAL regardless of the raw threshold.
const critical = computeReplenishment({
  stockOnHand: 12,
  averageDailyUsage: 2,
  leadTimeDays: 7,
  safetyStock: 5,
});
assert.equal(critical.daysOfCover, 6);
assert.equal(critical.urgency, 'CRITICAL');
assert.equal(critical.suggestedQuantity, 7);
console.log('critical urgency ok');

const empty = computeReplenishment({ ...base, stockOnHand: 0 });
assert.equal(empty.urgency, 'CRITICAL');
assert.equal(empty.daysOfCover, 0);
console.log('empty stock ok');

// Minimum order quantity wins over the computed shortfall.
const moq = computeReplenishment({
  stockOnHand: 16,
  averageDailyUsage: 2,
  leadTimeDays: 7,
  safetyStock: 5,
  minOrderQuantity: 50,
});
assert.equal(moq.suggestedQuantity, 50);
console.log('minimum order quantity ok');

// Negative or non-finite inputs must not produce negative advice.
const hostile = computeReplenishment({
  stockOnHand: -5,
  averageDailyUsage: Number.NaN,
  leadTimeDays: -3,
  safetyStock: -2,
});
assert.equal(hostile.reorderPoint, 0);
assert.equal(hostile.suggestedQuantity, 0);
assert.equal(hostile.urgency, 'CRITICAL');
console.log('hostile input handling ok');

// Unlimited cover while stock lasts and nothing is being consumed.
const idle = computeReplenishment({
  stockOnHand: 5,
  averageDailyUsage: 0,
  leadTimeDays: 7,
  safetyStock: 0,
});
assert.equal(idle.daysOfCover, Number.POSITIVE_INFINITY);
assert.equal(idle.urgency, 'OK');
console.log('idle stock ok');

// --- averageDailyUsage ------------------------------------------------
const now = new Date('2026-10-01T00:00:00Z');
const withinWindow = { quantity: 10, createdAt: '2026-09-25T00:00:00Z' };
const outsideWindow = { quantity: 500, createdAt: '2026-01-01T00:00:00Z' };

assert.equal(averageDailyUsage([withinWindow], 30, now), 10 / 30);
assert.equal(averageDailyUsage([withinWindow, outsideWindow], 30, now), 10 / 30);
assert.equal(averageDailyUsage([], 30, now), 0);
assert.equal(averageDailyUsage([{ quantity: 0, createdAt: '2026-09-25T00:00:00Z' }], 30, now), 0);
assert.equal(
  averageDailyUsage([{ quantity: 10, createdAt: 'not-a-date' }], 30, now),
  0
);
assert.equal(averageDailyUsage([withinWindow], 0, now), 0);
console.log('average daily usage ok');

console.log('replenishment test passed');