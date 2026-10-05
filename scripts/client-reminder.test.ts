import assert from 'node:assert/strict';
import { buildReminderPlan } from '../src/lib/clientLifecycle';

const plan = buildReminderPlan({
  companyName: 'Sunset Mart',
  relationshipStage: 'REPEAT',
  daysSinceLastProject: 140,
  openFollowUps: 1,
  referenceProjects: 2,
  lastProjectTitle: 'Window branding refresh',
});

assert.equal(plan.priority, 'HIGH');
assert.match(plan.subject, /Sunset Mart|follow-up|reconnect/i);
assert.match(plan.message, /Window branding refresh|reference|follow-up|reconnect/i);
assert.ok(plan.actions.length >= 3);

console.log('client reminder test passed');
