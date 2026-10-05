import assert from 'node:assert/strict';
import { buildClientPortfolioPack } from '../src/lib/clientLifecycle';

const pack = buildClientPortfolioPack({
  companyName: 'Sunset Mart',
  industry: 'Retail',
  projectCount: 3,
  referenceProjects: 2,
  openFollowUps: 1,
  daysSinceLastProject: 45,
  lastProjectTitle: 'Storefront refresh',
  notes: ['Strong leadership team', 'Fast approval process'],
  highlightProjects: ['Storefront refresh', 'Seasonal launch campaign'],
});

assert.equal(pack.priority, 'HIGH');
assert.match(pack.summary, /Sunset Mart|Retail|Storefront refresh/i);
assert.ok(pack.keyProofPoints.length >= 3);
assert.ok(pack.recommendedMessage.length > 40);

console.log('client portfolio pack test passed');
