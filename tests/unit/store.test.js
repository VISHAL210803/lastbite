import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { STORAGE_KEY, loadSeedData, createStore } from '../../js/app/store.js';

const root = new URL('../../', import.meta.url);
const businesses = JSON.parse(await readFile(new URL('data/businesses.json', root), 'utf8'));
const seedListings = JSON.parse(await readFile(new URL('data/listings.json', root), 'utf8'));

const NOW = '2026-12-16T08:00:00.000Z';
const SEED_IDS = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10', 'l11'];
const VALID_INPUT = {
  businessId: '2',
  itemName: 'Fresh croissant box',
  originalPrice: '10.00',
  price: '6.00',
  collectBefore: '19:30',
};

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function makeStore(overrides = {}) {
  const { storage = createMemoryStorage(), ...rest } = overrides;
  return createStore({
    businesses,
    seedListings,
    storage,
    now: () => new Date(NOW),
    createId: () => 'custom-test-1',
    createOrderCode: () => 'LB-ABC234',
    ...rest,
  });
}

function assertRejected(overrides, expectedErrors) {
  const storage = createMemoryStorage();
  const store = makeStore({ storage });
  const result = store.publishListing({ ...VALID_INPUT, ...overrides });
  assert.deepEqual(result, { ok: false, errors: expectedErrors });
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(store.getListings().length, 11);
}

test('reads the eight businesses and eleven seed listings in order', () => {
  const store = makeStore();
  assert.deepEqual(store.getBusinesses(), businesses);

  const views = store.getListings();
  assert.equal(views.length, 11);
  assert.deepEqual(views.map((view) => view.id), SEED_IDS);
  assert.deepEqual(views[0], {
    id: 'l1',
    businessId: 1,
    itemName: 'Assorted bread box',
    originalPriceSen: 1200,
    priceSen: 500,
    collectBefore: '20:00',
    businessName: 'Roti Rimba Bakery',
    businessType: 'Bakery',
    distanceM: 350,
    closesAt: '20:00',
  });
  assert.deepEqual(store.getListing('l1'), views[0]);
  assert.equal(store.getListing('missing'), undefined);
});

test('rejects a business that is not one of the eight seed businesses', () => {
  assertRejected({ businessId: '999' }, { businessId: 'Choose a business.' });
});

test('rejects an empty item name', () => {
  assertRejected({ itemName: '   ' }, { itemName: 'Enter an item name.' });
});

test('rejects an item name longer than 120 characters', () => {
  assertRejected(
    { itemName: 'a'.repeat(121) },
    { itemName: 'Item name must be 120 characters or fewer.' },
  );
});

test('rejects a missing original price', () => {
  assertRejected({ originalPrice: '' }, { originalPrice: 'Enter an original price.' });
});

test('rejects an invalid, zero or too-large original price', () => {
  for (const originalPrice of ['abc', '0', '0.00', '-1', '1.234', '10000', '5.']) {
    assertRejected(
      { originalPrice },
      { originalPrice: 'Enter an original price from RM 0.01 to RM 9999.99.' },
    );
  }
});

test('rejects a missing selling price', () => {
  assertRejected({ price: '' }, { price: 'Enter a selling price.' });
});

test('rejects an invalid, zero or too-large selling price', () => {
  for (const price of ['abc', '0', '0.00', '-1', '1.234', '10000', '5.']) {
    assertRejected({ price }, { price: 'Enter a selling price from RM 0.01 to RM 9999.99.' });
  }
});

test('rejects a selling price above the original price', () => {
  assertRejected(
    { originalPrice: '5.00', price: '5.01' },
    { price: 'Selling price cannot be more than the original price.' },
  );
});

test('rejects a missing expiry time', () => {
  assertRejected({ collectBefore: '' }, { collectBefore: 'Choose an expiry time.' });
});

test('rejects an invalid expiry time', () => {
  for (const collectBefore of ['24:00', '19:60', '9:30', '19:30:00', 'abc']) {
    assertRejected({ collectBefore }, { collectBefore: 'Enter a valid expiry time.' });
  }
});

test('reports every empty-field error at once', () => {
  assertRejected(
    { businessId: '', itemName: '', originalPrice: '', price: '', collectBefore: '' },
    {
      businessId: 'Choose a business.',
      itemName: 'Enter an item name.',
      originalPrice: 'Enter an original price.',
      price: 'Enter a selling price.',
      collectBefore: 'Choose an expiry time.',
    },
  );
});

test('accepts equal prices and a 120-character item name', () => {
  const store = makeStore({ createId: () => 'custom-boundary' });
  const result = store.publishListing({
    ...VALID_INPUT,
    itemName: 'a'.repeat(120),
    originalPrice: '5.00',
    price: '5.00',
  });

  assert.equal(result.ok, true);
  assert.equal(result.listing.id, 'custom-boundary');
  assert.equal(result.listing.itemName.length, 120);
  assert.equal(result.listing.originalPriceSen, 500);
  assert.equal(result.listing.priceSen, 500);
});

test('publishes a listing first, saves only runtime records, and rehydrates it', () => {
  const storage = createMemoryStorage();
  const store = makeStore({ storage, createId: () => 'custom-test-1' });
  const result = store.publishListing({
    businessId: '2',
    itemName: '  Fresh croissant box  ',
    originalPrice: '10.00',
    price: '6.00',
    collectBefore: '19:30',
  });

  const savedListing = {
    id: 'custom-test-1',
    businessId: 2,
    itemName: 'Fresh croissant box',
    originalPriceSen: 1000,
    priceSen: 600,
    collectBefore: '19:30',
  };
  assert.equal(result.ok, true);
  assert.deepEqual(result.listing, {
    ...savedListing,
    businessName: 'Kedai Kopi Senja',
    businessType: 'Cafe',
    distanceM: 600,
    closesAt: '21:00',
  });

  const views = store.getListings();
  assert.equal(views.length, 12);
  assert.equal(views[0].id, 'custom-test-1');
  assert.deepEqual(views.slice(1).map((view) => view.id), SEED_IDS);
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), {
    customListings: [savedListing],
    orders: [],
  });

  const reopened = makeStore({ storage });
  const reopenedViews = reopened.getListings();
  assert.equal(reopenedViews.length, 12);
  assert.deepEqual(reopenedViews[0], result.listing);
  assert.deepEqual(reopenedViews.map((view) => view.id), ['custom-test-1', ...SEED_IDS]);
  assert.equal(new Set(reopenedViews.map((view) => view.id)).size, 12);
});

test('places the newest published listing before older custom listings', () => {
  let nextId = 0;
  const store = makeStore({ createId: () => `custom-${(nextId += 1)}` });

  store.publishListing({ ...VALID_INPUT, itemName: 'First box' });
  store.publishListing({ ...VALID_INPUT, itemName: 'Second box' });

  assert.deepEqual(
    store.getListings().map((view) => view.id),
    ['custom-2', 'custom-1', ...SEED_IDS],
  );
});

test('generates custom-prefixed listing IDs by default', () => {
  const store = makeStore({ createId: undefined });
  const result = store.publishListing(VALID_INPUT);

  assert.equal(result.ok, true);
  assert.match(result.listing.id, /^custom-.+/);
});

test('hydrates valid stored custom listings and orders', () => {
  const savedListing = {
    id: 'custom-saved',
    businessId: 2,
    itemName: 'Saved pastry',
    originalPriceSen: 900,
    priceSen: 400,
    collectBefore: '19:00',
  };
  const savedOrder = {
    orderCode: 'LB-ABC234',
    listingId: 'l1',
    itemName: 'Assorted bread box',
    businessName: 'Roti Rimba Bakery',
    totalSen: 500,
    collectBefore: '20:00',
    createdAt: NOW,
  };
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ customListings: [savedListing], orders: [savedOrder] }),
  });
  const store = makeStore({ storage });
  const views = store.getListings();

  assert.equal(views.length, 12);
  assert.equal(views[0].id, 'custom-saved');
  assert.equal(views[0].businessName, 'Kedai Kopi Senja');
  assert.deepEqual(store.getOrder('LB-ABC234'), savedOrder);
});

test('accepts a stored empty-state payload as valid', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ customListings: [], orders: [] }),
  });
  const store = makeStore({ storage });

  assert.deepEqual(store.getListings().map((view) => view.id), SEED_IDS);
  assert.equal(store.getOrder('LB-ABC234'), undefined);
});

test('falls back to empty runtime state for missing, malformed and wrong-shape payloads', () => {
  const validListing = {
    id: 'custom-valid',
    businessId: 2,
    itemName: 'Valid pastry',
    originalPriceSen: 800,
    priceSen: 400,
    collectBefore: '19:00',
  };
  const validOrder = {
    orderCode: 'LB-ABC234',
    listingId: 'l1',
    itemName: 'Assorted bread box',
    businessName: 'Roti Rimba Bakery',
    totalSen: 500,
    collectBefore: '20:00',
    createdAt: NOW,
  };
  const invalidPayloads = [
    ['missing', null],
    ['invalid JSON', 'not json'],
    ['array root', '[]'],
    ['null root', 'null'],
    ['missing arrays', '{}'],
    ['wrong customListings type', JSON.stringify({ customListings: {}, orders: [] })],
    ['wrong orders type', JSON.stringify({ customListings: [], orders: {} })],
    [
      'malformed listing discards valid state',
      JSON.stringify({
        customListings: [{ ...validListing, priceSen: 900 }],
        orders: [validOrder],
      }),
    ],
    [
      'malformed order discards valid state',
      JSON.stringify({
        customListings: [validListing],
        orders: [{ ...validOrder, orderCode: 'NOT-A-VALID-CODE' }],
      }),
    ],
  ];

  for (const [label, payload] of invalidPayloads) {
    const storage = createMemoryStorage(payload === null ? {} : { [STORAGE_KEY]: payload });
    let store;
    assert.doesNotThrow(() => {
      store = makeStore({ storage });
    }, label);
    const views = store.getListings();
    assert.deepEqual(views.map((view) => view.id), SEED_IDS, label);
    assert.equal(store.getOrder('LB-ABC234'), undefined, label);
  }
});

test('shape-checks every stored custom listing field', () => {
  const validListing = {
    id: 'custom-valid',
    businessId: 2,
    itemName: 'Valid pastry',
    originalPriceSen: 800,
    priceSen: 400,
    collectBefore: '19:00',
  };
  const malformedListings = [
    { ...validListing, id: 42 },
    { ...validListing, businessId: '2' },
    { ...validListing, itemName: 99 },
    { ...validListing, originalPriceSen: '800' },
    { ...validListing, originalPriceSen: 800.5 },
    { ...validListing, priceSen: 0 },
    { ...validListing, priceSen: 801 },
    { ...validListing, collectBefore: '24:00' },
    { id: 'custom-missing-fields', businessId: 2 },
  ];

  for (const listing of malformedListings) {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ customListings: [listing], orders: [] }),
    });
    const store = makeStore({ storage });
    assert.deepEqual(
      store.getListings().map((view) => view.id),
      SEED_IDS,
      JSON.stringify(listing),
    );
  }
});

test('shape-checks every stored order field', () => {
  const validOrder = {
    orderCode: 'LB-ABC234',
    listingId: 'l1',
    itemName: 'Assorted bread box',
    businessName: 'Roti Rimba Bakery',
    totalSen: 500,
    collectBefore: '20:00',
    createdAt: NOW,
  };
  const malformedOrders = [
    { ...validOrder, orderCode: 'LB-ABC12' },
    { ...validOrder, orderCode: 'LB-ABC12O' },
    { ...validOrder, listingId: 1 },
    { ...validOrder, itemName: 5 },
    { ...validOrder, businessName: null },
    { ...validOrder, totalSen: '500' },
    { ...validOrder, totalSen: 500.5 },
    { ...validOrder, totalSen: 0 },
    { ...validOrder, collectBefore: '9:30' },
    { ...validOrder, createdAt: 123 },
    { ...validOrder, createdAt: 'not-a-date' },
    { orderCode: 'LB-ABC234', listingId: 'l1' },
  ];

  for (const order of malformedOrders) {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        customListings: [
          {
            id: 'custom-valid',
            businessId: 2,
            itemName: 'Valid pastry',
            originalPriceSen: 800,
            priceSen: 400,
            collectBefore: '19:00',
          },
        ],
        orders: [order],
      }),
    });
    const store = makeStore({ storage });
    assert.deepEqual(
      store.getListings().map((view) => view.id),
      SEED_IDS,
      JSON.stringify(order),
    );
    assert.equal(store.getOrder('LB-ABC234'), undefined, JSON.stringify(order));
  }
});

test('omits stored listings with an unknown business while keeping valid data', () => {
  const staleListing = {
    id: 'custom-stale',
    businessId: 999,
    itemName: 'Mystery box',
    originalPriceSen: 900,
    priceSen: 400,
    collectBefore: '19:00',
  };
  const validListing = {
    id: 'custom-valid',
    businessId: 2,
    itemName: 'Senja pastry',
    originalPriceSen: 800,
    priceSen: 350,
    collectBefore: '21:00',
  };
  const savedOrder = {
    orderCode: 'LB-ABC234',
    listingId: 'l1',
    itemName: 'Assorted bread box',
    businessName: 'Roti Rimba Bakery',
    totalSen: 500,
    collectBefore: '20:00',
    createdAt: NOW,
  };
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({
      customListings: [staleListing, validListing],
      orders: [savedOrder],
    }),
  });
  const store = makeStore({ storage });

  const views = store.getListings();
  assert.deepEqual(views.map((view) => view.id), ['custom-valid', ...SEED_IDS]);
  assert.equal(store.getListing('custom-stale'), undefined);
  assert.deepEqual(store.getOrder('LB-ABC234'), savedOrder);
});

test('continues in memory when each storage method throws', () => {
  for (const failingMethod of ['getItem', 'setItem', 'removeItem']) {
    const backing = createMemoryStorage();
    const storage = {
      getItem(key) {
        if (failingMethod === 'getItem') throw new Error('getItem failed');
        return backing.getItem(key);
      },
      setItem(key, value) {
        if (failingMethod === 'setItem') throw new Error('setItem failed');
        backing.setItem(key, value);
      },
      removeItem(key) {
        if (failingMethod === 'removeItem') throw new Error('removeItem failed');
        backing.removeItem(key);
      },
    };

    let store;
    assert.doesNotThrow(() => {
      store = makeStore({ storage });
    }, failingMethod);

    const published = store.publishListing(VALID_INPUT);
    assert.equal(published.ok, true, failingMethod);
    assert.equal(store.getListings().length, 12, failingMethod);
    assert.equal(store.getListing('custom-test-1').itemName, VALID_INPUT.itemName, failingMethod);

    const ordered = store.createOrder('l1');
    assert.equal(ordered.ok, true, failingMethod);
    assert.deepEqual(store.getOrder('LB-ABC234'), ordered.order, failingMethod);
  }
});

test('uses a no-op storage when provided storage is missing required methods', () => {
  const candidates = [
    {},
    { getItem: 'not a function', setItem() {} },
    { getItem() { return null; }, setItem: 42 },
    null,
  ];

  for (const storage of candidates) {
    let store;
    assert.doesNotThrow(() => {
      store = makeStore({ storage });
    });

    const published = store.publishListing(VALID_INPUT);
    assert.equal(published.ok, true);
    assert.equal(store.getListings().length, 12);

    const ordered = store.createOrder('l1');
    assert.equal(ordered.ok, true);
    assert.equal(store.getOrder('LB-ABC234').orderCode, 'LB-ABC234');
  }
});

test('falls back to in-memory storage when reading globalThis.localStorage throws', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('localStorage blocked');
      },
    });

    const store = createStore({
      businesses,
      seedListings,
      now: () => new Date(NOW),
      createId: () => 'custom-test-1',
      createOrderCode: () => 'LB-ABC234',
    });
    const published = store.publishListing(VALID_INPUT);
    assert.equal(published.ok, true);
    assert.equal(store.getListings().length, 12);

    const ordered = store.createOrder('l1');
    assert.equal(ordered.ok, true);
    assert.equal(store.getOrder('LB-ABC234').orderCode, 'LB-ABC234');
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('keeps fixtures, seed data and saved state isolated from caller mutations', () => {
  const businessSnapshot = structuredClone(businesses);
  const listingSnapshot = structuredClone(seedListings);
  const storage = createMemoryStorage();
  const store = makeStore({ storage });
  assert.equal(store.publishListing(VALID_INPUT).ok, true);
  const createdOrder = store.createOrder('l1');
  assert.equal(createdOrder.ok, true);

  const businessViews = store.getBusinesses();
  businessViews[0].name = 'Mutated Bakery';
  businessViews.push({ id: 99, name: 'Injected', type: 'Cafe', distanceM: 1, closesAt: '00:00' });
  businessViews.splice(1, 1);

  const listingViews = store.getListings();
  listingViews[0].itemName = 'Mutated custom';
  listingViews[0].priceSen = 1;
  listingViews.splice(1, 1);
  listingViews.push({ id: 'injected' });

  const listingOne = store.getListing('l1');
  listingOne.itemName = 'Mutated l1';
  listingOne.priceSen = 999;
  listingOne.originalPriceSen = 1;

  const orderView = store.getOrder('LB-ABC234');
  orderView.totalSen = 1;
  orderView.itemName = 'Mutated order';

  assert.deepEqual(businesses, businessSnapshot);
  assert.deepEqual(seedListings, listingSnapshot);

  const reopened = makeStore({ storage });
  const reopenedViews = reopened.getListings();
  assert.equal(reopenedViews.length, 12);
  assert.equal(reopenedViews[0].id, 'custom-test-1');
  assert.equal(reopenedViews[0].itemName, 'Fresh croissant box');
  assert.equal(reopenedViews[0].priceSen, 600);
  assert.deepEqual(reopenedViews.slice(1).map((view) => view.id), SEED_IDS);
  assert.deepEqual(reopened.getBusinesses(), businessSnapshot);
  assert.deepEqual(reopened.getListing('l1'), {
    ...listingSnapshot[0],
    businessName: 'Roti Rimba Bakery',
    businessType: 'Bakery',
    distanceM: 350,
    closesAt: '20:00',
  });
  assert.deepEqual(reopened.getOrder('LB-ABC234'), createdOrder.order);

  const fresh = makeStore({ storage: createMemoryStorage() });
  assert.deepEqual(fresh.getBusinesses(), businessSnapshot);
  assert.deepEqual(fresh.getListings().map((view) => view.id), SEED_IDS);
  assert.deepEqual(fresh.getListings()[0], {
    ...listingSnapshot[0],
    businessName: 'Roti Rimba Bakery',
    businessType: 'Bakery',
    distanceM: 350,
    closesAt: '20:00',
  });

  const saved = JSON.parse(storage.getItem(STORAGE_KEY));
  assert.deepEqual(Object.keys(saved).sort(), ['customListings', 'orders']);
  assert.deepEqual(saved.customListings, [
    {
      id: 'custom-test-1',
      businessId: 2,
      itemName: 'Fresh croissant box',
      originalPriceSen: 1000,
      priceSen: 600,
      collectBefore: '19:30',
    },
  ]);
  assert.equal(saved.orders.length, 1);
});

test('stores HTML-like item names literally with only outer whitespace trimmed', () => {
  const storage = createMemoryStorage();
  const store = makeStore({ storage });
  const itemName = '<img src=x onerror="window.__xss=1">';
  const result = store.publishListing({ ...VALID_INPUT, itemName: `  ${itemName}  ` });

  assert.equal(result.ok, true);
  assert.equal(result.listing.itemName, itemName);
  assert.equal(store.getListings()[0].itemName, itemName);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).customListings[0].itemName, itemName);
});

test('creates an order with the exact contract and persists it', () => {
  const storage = createMemoryStorage();
  const store = makeStore({ storage });
  const expectedOrder = {
    orderCode: 'LB-ABC234',
    listingId: 'l1',
    itemName: 'Assorted bread box',
    businessName: 'Roti Rimba Bakery',
    totalSen: 500,
    collectBefore: '20:00',
    createdAt: NOW,
  };

  assert.deepEqual(store.createOrder('l1'), { ok: true, order: expectedOrder });
  assert.deepEqual(store.getOrder('LB-ABC234'), expectedOrder);
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), {
    customListings: [],
    orders: [expectedOrder],
  });

  const reopened = makeStore({ storage });
  assert.deepEqual(reopened.getOrder('LB-ABC234'), expectedOrder);

  assert.deepEqual(store.createOrder('missing'), {
    ok: false,
    error: 'This listing is no longer available.',
  });
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).orders.length, 1);
});

test('retries an existing order code until a unique code is generated', () => {
  const codes = ['LB-ABC234', 'LB-ABC234', 'LB-NEW234'];
  let call = 0;
  const storage = createMemoryStorage();
  const store = makeStore({
    storage,
    createOrderCode: () => codes[call++],
  });

  assert.equal(store.createOrder('l1').order.orderCode, 'LB-ABC234');
  const second = store.createOrder('l1');
  assert.equal(second.ok, true);
  assert.equal(second.order.orderCode, 'LB-NEW234');
  assert.equal(call, 3);
  assert.deepEqual(
    JSON.parse(storage.getItem(STORAGE_KEY)).orders.map((order) => order.orderCode),
    ['LB-ABC234', 'LB-NEW234'],
  );
});

test('returns a fixed error after ten duplicate order-code attempts', () => {
  let calls = 0;
  const storage = createMemoryStorage();
  const store = makeStore({
    storage,
    createOrderCode: () => {
      calls += 1;
      return 'LB-ABC234';
    },
  });

  assert.equal(store.createOrder('l1').ok, true);
  const callsBefore = calls;
  assert.deepEqual(store.createOrder('l1'), {
    ok: false,
    error: 'Could not create a unique order code. Please try again.',
  });
  assert.equal(calls - callsBefore, 10);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).orders.length, 1);
});

test('generates twenty unique valid order codes by default', () => {
  const storage = createMemoryStorage();
  const store = makeStore({ storage, createOrderCode: undefined });
  const codes = [];

  for (let index = 0; index < 20; index += 1) {
    const result = store.createOrder('l1');
    assert.equal(result.ok, true);
    codes.push(result.order.orderCode);
  }

  for (const code of codes) {
    assert.match(code, /^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  }
  assert.equal(new Set(codes).size, 20);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).orders.length, 20);
});

test('loadSeedData fetches both seed files and returns their arrays', async () => {
  const requested = [];
  const fakeFetch = async (url) => {
    const href = String(url);
    requested.push(href);
    if (href.endsWith('/data/businesses.json')) {
      return { ok: true, async json() { return businesses; } };
    }
    if (href.endsWith('/data/listings.json')) {
      return { ok: true, async json() { return seedListings; } };
    }
    return { ok: false, async json() { throw new Error('Unexpected URL'); } };
  };

  const result = await loadSeedData(fakeFetch);
  assert.deepEqual(result, { businesses, listings: seedListings });
  assert.equal(requested.length, 2);
  assert.ok(requested.some((url) => url.endsWith('/data/businesses.json')));
  assert.ok(requested.some((url) => url.endsWith('/data/listings.json')));
});

test('loadSeedData rejects when either response is not ok', async () => {
  for (const failingFile of ['businesses.json', 'listings.json']) {
    const fakeFetch = async (url) => {
      const ok = !String(url).endsWith(`/${failingFile}`);
      return { ok, async json() { return ok ? [] : {}; } };
    };

    await assert.rejects(
      () => loadSeedData(fakeFetch),
      (error) => {
        assert.ok(error instanceof Error);
        assert.match(
          error.message,
          new RegExp(`^Could not load .*${failingFile.replace('.', '\\.')}$`),
        );
        return true;
      },
    );
  }
});
