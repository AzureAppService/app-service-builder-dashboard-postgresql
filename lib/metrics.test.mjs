import assert from 'node:assert/strict';
import test from 'node:test';
import { availableMonths, summarize } from './metrics.mjs';

const rows = [
  { date: '2026-06-02', region: 'Europe', channel: 'Direct', amount: 250, status: 'Paid' },
  { date: '2026-06-01', region: 'Europe', channel: 'Direct', amount: 900, status: 'Refunded' },
  { date: '2026-05-01', region: 'Americas', channel: 'Partner', amount: 100, status: 'Paid' },
];

test('filters compose; only paid orders contribute to both charts and revenue', () => {
  const result = summarize(rows, { region: 'Europe', channel: 'Direct' }, availableMonths(rows));
  assert.equal(result.scoped.length, 2);
  assert.equal(result.revenue, 250);
  assert.equal(result.average, 250);
  assert.deepEqual(result.mix, [['Direct', 250]]);
  assert.deepEqual(result.trend, [['2026-05', 0], ['2026-06', 250]]);
});

test('period is anchored to the dataset, not the clock or selected region', () => {
  const result = summarize(rows, { period: '1', region: 'Americas' }, availableMonths(rows));
  assert.deepEqual(result.scoped, []);
  assert.deepEqual(result.trend, [['2026-06', 0]]);
  assert.equal(result.average, 0);
});
