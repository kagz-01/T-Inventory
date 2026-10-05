import assert from 'node:assert/strict';
import { deriveRelationshipStage, buildClientPortfolioSummary } from '../src/lib/clientLifecycle';

const leadStage = deriveRelationshipStage({
  projectCount: 0,
  referenceProjects: 0,
  openFollowUps: 1,
  daysSinceLastProject: 90,
});
assert.equal(leadStage, 'LEAD');

const repeatStage = deriveRelationshipStage({
  projectCount: 2,
  referenceProjects: 2,
  openFollowUps: 0,
  daysSinceLastProject: 28,
});
assert.equal(repeatStage, 'REPEAT');

const inactiveStage = deriveRelationshipStage({
  projectCount: 1,
  referenceProjects: 0,
  openFollowUps: 0,
  daysSinceLastProject: 500,
});
assert.equal(inactiveStage, 'INACTIVE');

const summary = buildClientPortfolioSummary({
  projectCount: 3,
  referenceProjects: 2,
  openFollowUps: 0,
  daysSinceLastProject: 15,
  lastProjectTitle: 'Main signage refresh',
});
assert.equal(summary.relationshipStage, 'VIP');
assert.equal(summary.healthScore, 100);
assert.match(summary.nextAction, /follow-?up/i);

console.log('client lifecycle test passed');
