import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const businesses = JSON.parse(await readFile(new URL('data/businesses.json', root), 'utf8'));
const listings = JSON.parse(await readFile(new URL('data/listings.json', root), 'utf8'));

const expectedBusinesses = [
  { id: 1, name: 'Roti Rimba Bakery', type: 'Bakery', distanceM: 350, closesAt: '20:00' },
  { id: 2, name: 'Kedai Kopi Senja', type: 'Cafe', distanceM: 600, closesAt: '21:00' },
  { id: 3, name: 'Warung Mak Teh', type: 'Restaurant', distanceM: 450, closesAt: '21:30' },
  { id: 4, name: 'Pondok Pastri', type: 'Bakery', distanceM: 900, closesAt: '19:00' },
  { id: 5, name: 'Sudut Siswa Cafe', type: 'Cafe', distanceM: 200, closesAt: '18:00' },
  { id: 6, name: 'Dapur Nusa', type: 'Restaurant', distanceM: 750, closesAt: '20:30' },
  { id: 7, name: 'Bistro Bayu', type: 'Restaurant', distanceM: 1200, closesAt: '22:00' },
  { id: 8, name: 'Kuih Kita', type: 'Bakery', distanceM: 500, closesAt: '18:30' },
];

const expectedListings = [
  { id: 'l1', businessId: 1, itemName: 'Assorted bread box', originalPriceSen: 1200, priceSen: 500, collectBefore: '20:00' },
  { id: 'l2', businessId: 1, itemName: 'Cream cheese bun x2', originalPriceSen: 800, priceSen: 350, collectBefore: '20:00' },
  { id: 'l3', businessId: 2, itemName: 'Chicken pesto sandwich', originalPriceSen: 1300, priceSen: 600, collectBefore: '21:00' },
  { id: 'l4', businessId: 2, itemName: 'Slice of cake', originalPriceSen: 1100, priceSen: 450, collectBefore: '21:00' },
  { id: 'l5', businessId: 3, itemName: 'Nasi lemak ayam set', originalPriceSen: 950, priceSen: 500, collectBefore: '21:30' },
  { id: 'l6', businessId: 3, itemName: 'Mee goreng', originalPriceSen: 700, priceSen: 350, collectBefore: '21:30' },
  { id: 'l7', businessId: 4, itemName: 'Pastry box', originalPriceSen: 1400, priceSen: 600, collectBefore: '19:00' },
  { id: 'l8', businessId: 5, itemName: 'Student set meal', originalPriceSen: 1000, priceSen: 500, collectBefore: '18:00' },
  { id: 'l9', businessId: 6, itemName: 'Nasi campur', originalPriceSen: 850, priceSen: 450, collectBefore: '20:30' },
  { id: 'l10', businessId: 7, itemName: 'Aglio olio pasta', originalPriceSen: 1600, priceSen: 700, collectBefore: '22:00' },
  { id: 'l11', businessId: 8, itemName: 'Assorted kuih', originalPriceSen: 600, priceSen: 250, collectBefore: '18:30' },
];

test('businesses match the eight supplied rows in order with exact keys', () => {
  assert.equal(businesses.length, 8);
  assert.deepEqual(businesses, expectedBusinesses);
  for (const business of businesses) {
    assert.deepEqual(Object.keys(business).sort(), ['closesAt', 'distanceM', 'id', 'name', 'type']);
  }
});

test('listings match the eleven supplied rows in order', () => {
  assert.equal(listings.length, 11);
  assert.deepEqual(listings.map((listing) => listing.id), ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10', 'l11']);
  assert.deepEqual(listings, expectedListings);
  for (const listing of listings) {
    assert.deepEqual(Object.keys(listing).sort(), [
      'businessId',
      'collectBefore',
      'id',
      'itemName',
      'originalPriceSen',
      'priceSen',
    ]);
  }
});

test('spot-checked rows carry sen prices and 24-hour times', () => {
  const byId = new Map(listings.map((listing) => [listing.id, listing]));
  assert.deepEqual(byId.get('l1'), { id: 'l1', businessId: 1, itemName: 'Assorted bread box', originalPriceSen: 1200, priceSen: 500, collectBefore: '20:00' });
  assert.deepEqual(byId.get('l3'), { id: 'l3', businessId: 2, itemName: 'Chicken pesto sandwich', originalPriceSen: 1300, priceSen: 600, collectBefore: '21:00' });
  assert.deepEqual(byId.get('l7'), { id: 'l7', businessId: 4, itemName: 'Pastry box', originalPriceSen: 1400, priceSen: 600, collectBefore: '19:00' });
  assert.deepEqual(byId.get('l10'), { id: 'l10', businessId: 7, itemName: 'Aglio olio pasta', originalPriceSen: 1600, priceSen: 700, collectBefore: '22:00' });
  assert.deepEqual(byId.get('l11'), { id: 'l11', businessId: 8, itemName: 'Assorted kuih', originalPriceSen: 600, priceSen: 250, collectBefore: '18:30' });
});

test('listing references, prices and times are internally consistent', () => {
  const businessIds = new Set(businesses.map((business) => business.id));
  for (const listing of listings) {
    assert.ok(businessIds.has(listing.businessId), `${listing.id} references unknown business ${listing.businessId}`);
    assert.ok(Number.isInteger(listing.priceSen) && listing.priceSen > 0, `${listing.id} priceSen must be a positive integer`);
    assert.ok(listing.priceSen < listing.originalPriceSen, `${listing.id} priceSen must be less than originalPriceSen`);
    assert.match(listing.collectBefore, /^([01]\d|2[0-3]):[0-5]\d$/);
  }
});
