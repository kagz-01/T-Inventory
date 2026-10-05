import assert from 'node:assert/strict';
import { buildPortfolioRecommendation } from '../src/lib/clientLifecycle';

const recommendation = buildPortfolioRecommendation({
  companyName: 'Nova Build',
  industry: 'Retail',
  projectCount: 3,
  referenceProjects: 2,
  openFollowUps: 0,
  daysSinceLastProject: 18,
  lastProjectTitle: 'Main signage refresh',
});

assert.equal(recommendation.priority, 'HIGH');
assert.match(recommendation.salesAngle, /repeat|retail|reconnect/i);
assert.ok(recommendation.proofPoints.length >= 3);
assert.match(recommendation.nextStep, /portfolio|proposal|follow-up|reconnect/i);

console.log('client portfolio test passed');
