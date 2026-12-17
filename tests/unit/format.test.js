import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePriceToSen,
  formatMoney,
  formatTime,
  formatDistance,
} from '../../js/app/format.js';

test('parsePriceToSen converts valid prices to integer sen', () => {
  assert.equal(parsePriceToSen('5'), 500);
  assert.equal(parsePriceToSen('5.5'), 550);
  assert.equal(parsePriceToSen('5.50'), 550);
  assert.equal(parsePriceToSen('0.01'), 1);
  assert.equal(parsePriceToSen('9999.99'), 999999);
  assert.equal(parsePriceToSen(' 12.00 '), 1200);
});

test('parsePriceToSen rejects invalid format, precision and range', () => {
  assert.equal(parsePriceToSen('12.345'), null);
  assert.equal(parsePriceToSen('10000'), null);
  assert.equal(parsePriceToSen('-1'), null);
  assert.equal(parsePriceToSen('abc'), null);
  assert.equal(parsePriceToSen(''), null);
  assert.equal(parsePriceToSen('5.'), null);
});

test('formatMoney formats integer sen as RM with two decimals', () => {
  assert.equal(formatMoney(1200), 'RM 12.00');
  assert.equal(formatMoney(500), 'RM 5.00');
  assert.equal(formatMoney(1), 'RM 0.01');
});

test('formatTime converts 24-hour times to 12-hour times', () => {
  assert.equal(formatTime('20:00'), '8:00 PM');
  assert.equal(formatTime('18:30'), '6:30 PM');
  assert.equal(formatTime('00:05'), '12:05 AM');
  assert.equal(formatTime('12:00'), '12:00 PM');
});

test('formatDistance formats metres and kilometres', () => {
  assert.equal(formatDistance(350), '350 m');
  assert.equal(formatDistance(900), '900 m');
  assert.equal(formatDistance(1200), '1.2 km');
});
