import assert from 'node:assert/strict';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  numberToWords,
} from '../src/lib/format';

assert.equal(formatCurrency(1234.5), 'KES 1,234.50');
assert.equal(formatCurrency(0), 'KES 0.00');
assert.equal(formatCurrency(null), 'KES 0.00');
assert.equal(formatCurrency(Number.NaN), 'KES 0.00');
assert.equal(formatCurrency(10, 'USD'), 'USD 10.00');
console.log('currency formatting ok');

assert.equal(formatNumber(1234.5), '1,234.5');
assert.equal(formatNumber(null), '0');
assert.equal(formatDate('2026-10-06'), '06 Oct 2026');
assert.equal(formatDate(null), '—');
assert.equal(formatDate('not-a-date'), '—');
console.log('number and date formatting ok');

// Receipts state the amount in words; the figure and the words must agree.
assert.equal(numberToWords(0), 'Zero');
assert.equal(numberToWords(1), 'One');
assert.equal(numberToWords(15), 'Fifteen');
assert.equal(numberToWords(20), 'Twenty');
assert.equal(numberToWords(21), 'Twenty-one');
assert.equal(numberToWords(99), 'Ninety-nine');
assert.equal(numberToWords(100), 'One hundred');
assert.equal(numberToWords(101), 'One hundred one');
assert.equal(numberToWords(1000), 'One thousand');
assert.equal(numberToWords(1500), 'One thousand five hundred');
assert.equal(numberToWords(100000), 'One hundred thousand');
assert.equal(numberToWords(1000000), 'One million');
assert.equal(numberToWords(2500000), 'Two million five hundred thousand');
assert.equal(numberToWords(1000000000), 'One billion');
assert.equal(numberToWords(1234567.89), 'One million two hundred thirty-four thousand five hundred sixty-seven and eighty-nine cents');
assert.equal(numberToWords(-500), 'Minus Five hundred');
assert.equal(numberToWords(null), 'Zero');
assert.equal(numberToWords(0.5), 'Zero and fifty cents');
console.log('amount in words ok');

console.log('format test passed');