import assert from 'node:assert/strict';
import test from 'node:test';
import { ResultPause } from '../../client/src/render/resultPause.js';

test('a late finishing effect restarts the one-second result hold', () => {
  const ending = new ResultPause();
  for (let frame = 0; frame < 9; frame++) assert.equal(ending.ready(100, false), false);
  assert.equal(ending.ready(100, true), false);
  assert.equal(ending.ready(100, false), false);
  assert.equal(ending.ready(5000, false), false);
  for (let frame = 0; frame < 8; frame++) assert.equal(ending.ready(100, false), false);
  assert.equal(ending.ready(99, false), false);
  assert.equal(ending.ready(1, false), true);
});
