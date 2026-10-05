import assert from 'node:assert/strict';
import { buildPortfolioExport } from '../src/lib/clientLifecycle';

const exportBrief = buildPortfolioExport({
  companyName: 'Sunset Mart',
  industry: 'Retail',
  projectCount: 4,
  referenceProjects: 2,
  openFollowUps: 1,
  daysSinceLastProject: 35,
  lastProjectTitle: 'Window branding refresh',
  highlightProjects: ['Window branding refresh', 'Seasonal launch campaign'],
  keyProofPoints: ['4 projects complete', '2 reference-ready samples'],
  recommendedMessage: 'We would love to reconnect on the next opportunity.',
});

assert.match(exportBrief.title, /Sunset Mart|Portfolio/i);
assert.ok(exportBrief.sections.length >= 3);
assert.ok(exportBrief.signature.length > 20);

console.log('client portfolio export brief test passed');
