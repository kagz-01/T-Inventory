import assert from 'node:assert/strict';
import { buildReminderQueue } from '../src/lib/clientLifecycle';

const queue = buildReminderQueue([
  {
    companyName: 'Sunset Mart',
    relationshipStage: 'REPEAT',
    daysSinceLastProject: 120,
    openFollowUps: 1,
    referenceProjects: 2,
    lastProjectTitle: 'Window branding refresh',
    dueAt: '2026-10-12',
  },
  {
    companyName: 'Greystone Co',
    relationshipStage: 'ACTIVE',
    daysSinceLastProject: 40,
    openFollowUps: 0,
    referenceProjects: 1,
    lastProjectTitle: 'Reception fit-out',
    dueAt: '2026-10-18',
  },
]);

assert.equal(queue.length, 2);
assert.ok(queue[0].priority === 'HIGH' || queue[0].priority === 'MEDIUM');
assert.match(queue[0].title, /Sunset Mart|remind|follow-up/i);
assert.ok(queue[0].actions.length >= 2);

console.log('client reminder queue test passed');
