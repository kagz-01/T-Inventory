import assert from 'node:assert/strict';
import { buildSalesOpportunityScore } from '../src/lib/clientLifecycle';

const opportunity = buildSalesOpportunityScore({
  companyName: 'Sunset Mart',
  relationshipStage: 'REPEAT',
  projectCount: 4,
  referenceProjects: 2,
  openFollowUps: 1,
  daysSinceLastProject: 52,
  score: 86,
});

assert.ok(opportunity.score >= 70);
assert.match(opportunity.bestChannel, /email|call|visit|message/i);
assert.match(opportunity.reason, /Sunset Mart|reference|repeat|project/i);

console.log('client sales opportunity score test passed');
