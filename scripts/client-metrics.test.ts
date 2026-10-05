import assert from 'node:assert/strict';
import { computeRepeatCustomer, summarizeClientMetrics } from '../src/lib/clientMetrics';

const companies = [
  { id: 'a', isRepeatCustomer: false },
  { id: 'b', isRepeatCustomer: false },
  { id: 'c', isRepeatCustomer: true },
];

const projects = [
  { id: 'p1', companyId: 'a', referenceEnabled: true, workCompletedAt: '2024-06-04T00:00:00.000Z' },
  { id: 'p2', companyId: 'a', referenceEnabled: true, workCompletedAt: '2025-02-15T00:00:00.000Z' },
  { id: 'p3', companyId: 'b', referenceEnabled: false, workCompletedAt: '2025-01-18T00:00:00.000Z' },
  { id: 'p4', companyId: 'c', referenceEnabled: true, workCompletedAt: '2026-01-10T00:00:00.000Z' },
];

const followUps = [
  { id: 'f1', status: 'OPEN' },
  { id: 'f2', status: 'DONE' },
  { id: 'f3', status: 'IN_PROGRESS' },
];

assert.equal(computeRepeatCustomer(2), true);
assert.equal(computeRepeatCustomer(1), false);

const summary = summarizeClientMetrics({ companies, projects, followUps });
assert.equal(summary.totalCustomers, 3);
assert.equal(summary.repeatCustomers, 2);
assert.equal(summary.totalProjects, 4);
assert.equal(summary.referenceProjects, 3);
assert.equal(summary.openFollowUps, 2);
assert.equal(summary.repeatRate, 66.67);

console.log('client metrics test passed');
