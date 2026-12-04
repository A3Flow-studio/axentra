import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAudienceLabels } from '../../src/services/labelParser.service.js';

test('parseAudienceLabels: aud-internal overrides all other labels', () => {
  const result = parseAudienceLabels(['aud-all', 'aud-org-alfa', 'aud-internal']);
  assert.deepEqual(result, [{ audienceType: 'internal', orgCode: null }]);
});

test('parseAudienceLabels: unlabeled article returns empty array (default deny)', () => {
  const result = parseAudienceLabels([]);
  assert.deepEqual(result, []);
});

test('parseAudienceLabels: supports multiple org labels without duplicates', () => {
  const result = parseAudienceLabels(['aud-org-alfa', 'aud-org-beta', 'aud-org-alfa']);
  assert.deepEqual(result, [
    { audienceType: 'org', orgCode: 'alfa' },
    { audienceType: 'org', orgCode: 'beta' },
  ]);
});

test.todo('DB Leakage Suite (Task B11): Alfa cannot see Beta/Gamma/internal/unlabeled articles');
