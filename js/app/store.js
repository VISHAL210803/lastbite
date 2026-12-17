import { MAX_PRICE_SEN, parsePriceToSen } from './format.js';

export const STORAGE_KEY = 'lastbite:v1';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const ORDER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ORDER_CODE_PATTERN = /^LB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const MAX_ORDER_CODE_ATTEMPTS = 10;

/**
 * @typedef {Object} Business
 * @property {number} id
 * @property {string} name
 * @property {string} type
 * @property {number} distanceM
 * @property {string} closesAt
 */

/**
 * @typedef {Object} Listing
 * @property {string} id
 * @property {number} businessId
 * @property {string} itemName
 * @property {number} originalPriceSen
 * @property {number} priceSen
 * @property {string} collectBefore
 */

/**
 * @typedef {Listing & {
 *   businessName: string,
 *   businessType: string,
 *   distanceM: number,
 *   closesAt: string,
 * }} ListingView
 */

/**
 * @typedef {Object} Order
 * @property {string} orderCode
 * @property {string} listingId
 * @property {string} itemName
 * @property {string} businessName
 * @property {number} totalSen
 * @property {string} collectBefore
 * @property {string} createdAt
 */

/**
 * @typedef {Object} ListingFormValues
 * @property {string} businessId
 * @property {string} itemName
 * @property {string} originalPrice
 * @property {string} price
 * @property {string} collectBefore
 */

/**
 * @typedef {Partial<Record<keyof ListingFormValues, string>>} ListingErrors
 */

/**
 * @typedef {Object} StoredState
 * @property {Listing[]} customListings
 * @property {Order[]} orders
 */

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidTime(value) {
  return typeof value === 'string' && TIME_PATTERN.test(value);
}

function createNoopStorage() {
  return {
    getItem() {
      return null;
    },
    setItem() {},
    removeItem() {},
  };
}

function getUsableStorage(candidate) {
  try {
    if (
      candidate &&
      typeof candidate.getItem === 'function' &&
      typeof candidate.setItem === 'function'
    ) {
      return candidate;
    }
  } catch {
    // Fall through to the no-op adapter.
  }
  return createNoopStorage();
}

function resolveStorage() {
  try {
    return getUsableStorage(globalThis.localStorage);
  } catch {
    return createNoopStorage();
  }
}

function selectStorage(options) {
  try {
    if (options.storage !== undefined) return getUsableStorage(options.storage);
  } catch {
    return createNoopStorage();
  }
  return resolveStorage();
}

function normalizeListing(value) {
  if (!isPlainObject(value)) return null;

  const { id, businessId, itemName, originalPriceSen, priceSen, collectBefore } = value;
  if (
    typeof id !== 'string' ||
    id.length === 0 ||
    !Number.isInteger(businessId) ||
    typeof itemName !== 'string' ||
    itemName.length === 0 ||
    !Number.isInteger(originalPriceSen) ||
    originalPriceSen <= 0 ||
    originalPriceSen > MAX_PRICE_SEN ||
    !Number.isInteger(priceSen) ||
    priceSen <= 0 ||
    priceSen > MAX_PRICE_SEN ||
    priceSen > originalPriceSen ||
    !isValidTime(collectBefore)
  ) {
    return null;
  }

  return { id, businessId, itemName, originalPriceSen, priceSen, collectBefore };
}

function normalizeOrder(value) {
  if (!isPlainObject(value)) return null;

  const {
    orderCode,
    listingId,
    itemName,
    businessName,
    totalSen,
    collectBefore,
    createdAt,
  } = value;
  if (
    typeof orderCode !== 'string' ||
    !ORDER_CODE_PATTERN.test(orderCode) ||
    typeof listingId !== 'string' ||
    listingId.length === 0 ||
    typeof itemName !== 'string' ||
    itemName.length === 0 ||
    typeof businessName !== 'string' ||
    businessName.length === 0 ||
    !Number.isInteger(totalSen) ||
    totalSen <= 0 ||
    totalSen > MAX_PRICE_SEN ||
    !isValidTime(collectBefore) ||
    typeof createdAt !== 'string' ||
    Number.isNaN(Date.parse(createdAt))
  ) {
    return null;
  }

  return { orderCode, listingId, itemName, businessName, totalSen, collectBefore, createdAt };
}

/**
 * @param {Storage | undefined} storage
 * @returns {StoredState}
 */
function hydrate(storage) {
  const empty = { customListings: [], orders: [] };
  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return empty;
  }
  if (typeof raw !== 'string' || raw.length === 0) return empty;

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (
    !isPlainObject(parsed) ||
    !Array.isArray(parsed.customListings) ||
    !Array.isArray(parsed.orders)
  ) {
    return empty;
  }

  const customListings = [];
  for (const record of parsed.customListings) {
    const listing = normalizeListing(record);
    if (!listing) return empty;
    customListings.push(listing);
  }

  const orders = [];
  for (const record of parsed.orders) {
    const order = normalizeOrder(record);
    if (!order) return empty;
    orders.push(order);
  }

  return { customListings, orders };
}

function generateDefaultId() {
  let cryptoObj;
  try {
    cryptoObj = globalThis.crypto;
  } catch {
    cryptoObj = undefined;
  }
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `custom-${cryptoObj.randomUUID()}`;
  }
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function generateDefaultOrderCode() {
  let cryptoObj;
  try {
    cryptoObj = globalThis.crypto;
  } catch {
    cryptoObj = undefined;
  }

  let suffix = '';
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const values = new Uint32Array(6);
    cryptoObj.getRandomValues(values);
    for (const value of values) {
      suffix += ORDER_CODE_ALPHABET[value % ORDER_CODE_ALPHABET.length];
    }
  } else {
    for (let index = 0; index < 6; index += 1) {
      suffix += ORDER_CODE_ALPHABET[Math.floor(Math.random() * ORDER_CODE_ALPHABET.length)];
    }
  }
  return `LB-${suffix}`;
}

function copyBusiness(business) {
  return {
    id: business.id,
    name: business.name,
    type: business.type,
    distanceM: business.distanceM,
    closesAt: business.closesAt,
  };
}

function copyListing(listing) {
  return {
    id: listing.id,
    businessId: listing.businessId,
    itemName: listing.itemName,
    originalPriceSen: listing.originalPriceSen,
    priceSen: listing.priceSen,
    collectBefore: listing.collectBefore,
  };
}

function buildListingView(listing, business) {
  return {
    ...copyListing(listing),
    businessName: business.name,
    businessType: business.type,
    distanceM: business.distanceM,
    closesAt: business.closesAt,
  };
}

/**
 * Fetch the read-only seed data from data/*.json.
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<{ businesses: Business[], listings: Listing[] }>}
 */
export async function loadSeedData(fetchImpl = globalThis.fetch) {
  const businessesUrl = new URL('../../data/businesses.json', import.meta.url);
  const listingsUrl = new URL('../../data/listings.json', import.meta.url);
  const [businessesResponse, listingsResponse] = await Promise.all([
    fetchImpl(businessesUrl),
    fetchImpl(listingsUrl),
  ]);

  if (!businessesResponse.ok) throw new Error(`Could not load ${businessesUrl}`);
  if (!listingsResponse.ok) throw new Error(`Could not load ${listingsUrl}`);

  const [businesses, listings] = await Promise.all([
    businessesResponse.json(),
    listingsResponse.json(),
  ]);
  return { businesses, listings };
}

/**
 * Create a store backed by seed data and the safe localStorage adapter.
 * @param {{
 *   businesses: Business[],
 *   seedListings: Listing[],
 *   storage?: Storage,
 *   now?: () => Date,
 *   createId?: () => string,
 *   createOrderCode?: () => string,
 * }} options
 */
export function createStore(options) {
  const storage = selectStorage(options);
  const now = typeof options.now === 'function' ? options.now : () => new Date();
  const createId = typeof options.createId === 'function' ? options.createId : generateDefaultId;
  const createOrderCode =
    typeof options.createOrderCode === 'function' ? options.createOrderCode : generateDefaultOrderCode;

  const inputBusinesses = Array.isArray(options.businesses) ? options.businesses : [];
  const inputSeedListings = Array.isArray(options.seedListings) ? options.seedListings : [];
  const privateBusinesses = Object.freeze(
    inputBusinesses.map((business) => Object.freeze({ ...business })),
  );
  const privateSeedListings = Object.freeze(
    inputSeedListings.map((listing) => Object.freeze({ ...listing })),
  );
  const businessById = new Map(
    privateBusinesses.map((business) => [business.id, business]),
  );

  const hydrated = hydrate(storage);
  const customListings = hydrated.customListings;
  const orders = hydrated.orders;

  function save() {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify({ customListings, orders }));
    } catch {
      // Persistence is best-effort; the in-memory session state remains usable.
    }
  }

  function toView(listing) {
    const business = businessById.get(listing.businessId);
    return business ? buildListingView(listing, business) : undefined;
  }

  function getBusinesses() {
    return privateBusinesses.map(copyBusiness);
  }

  function getListings() {
    const views = [];
    for (const listing of customListings) {
      const view = toView(listing);
      if (view) views.push(view);
    }
    for (const listing of privateSeedListings) {
      const view = toView(listing);
      if (view) views.push(view);
    }
    return views;
  }

  function getListing(listingId) {
    const listing =
      customListings.find((item) => item.id === listingId) ??
      privateSeedListings.find((item) => item.id === listingId);
    return listing ? toView(listing) : undefined;
  }

  function getOrder(orderCode) {
    const order = orders.find((item) => item.orderCode === orderCode);
    return order ? { ...order } : undefined;
  }

  /**
   * @param {ListingFormValues} values
   * @returns {{ ok: true, listing: ListingView } | { ok: false, errors: ListingErrors }}
   */
  function publishListing(values) {
    const input = isPlainObject(values) ? values : {};
    /** @type {ListingErrors} */
    const errors = {};

    const rawBusinessId =
      typeof input.businessId === 'string'
        ? input.businessId.trim()
        : String(input.businessId ?? '').trim();
    const business = privateBusinesses.find((item) => String(item.id) === rawBusinessId);
    if (!business) errors.businessId = 'Choose a business.';

    const itemName = typeof input.itemName === 'string' ? input.itemName.trim() : '';
    if (!itemName) {
      errors.itemName = 'Enter an item name.';
    } else if (itemName.length > 120) {
      errors.itemName = 'Item name must be 120 characters or fewer.';
    }

    const originalPriceText =
      typeof input.originalPrice === 'string' ? input.originalPrice.trim() : '';
    let originalPriceSen = null;
    if (!originalPriceText) {
      errors.originalPrice = 'Enter an original price.';
    } else {
      originalPriceSen = parsePriceToSen(originalPriceText);
      if (originalPriceSen === null || originalPriceSen <= 0) {
        errors.originalPrice = 'Enter an original price from RM 0.01 to RM 9999.99.';
      }
    }

    const priceText = typeof input.price === 'string' ? input.price.trim() : '';
    let priceSen = null;
    if (!priceText) {
      errors.price = 'Enter a selling price.';
    } else {
      priceSen = parsePriceToSen(priceText);
      if (priceSen === null || priceSen <= 0) {
        errors.price = 'Enter a selling price from RM 0.01 to RM 9999.99.';
      }
    }

    const originalPriceValid = typeof originalPriceSen === 'number' && originalPriceSen > 0;
    const priceValid = typeof priceSen === 'number' && priceSen > 0;
    if (originalPriceValid && priceValid && priceSen > originalPriceSen) {
      errors.price = 'Selling price cannot be more than the original price.';
    }

    const collectBefore =
      typeof input.collectBefore === 'string' ? input.collectBefore.trim() : '';
    if (!collectBefore) {
      errors.collectBefore = 'Choose an expiry time.';
    } else if (!isValidTime(collectBefore)) {
      errors.collectBefore = 'Enter a valid expiry time.';
    }

    if (Object.keys(errors).length > 0) return { ok: false, errors };

    const listing = {
      id: createId(),
      businessId: business.id,
      itemName,
      originalPriceSen,
      priceSen,
      collectBefore,
    };
    customListings.unshift(listing);
    save();
    return { ok: true, listing: buildListingView(listing, business) };
  }

  /**
   * @param {string} listingId
   * @returns {{ ok: true, order: Order } | { ok: false, error: string }}
   */
  function createOrder(listingId) {
    const listing = getListing(listingId);
    if (!listing) {
      return { ok: false, error: 'This listing is no longer available.' };
    }

    let orderCode;
    for (let attempt = 0; attempt < MAX_ORDER_CODE_ATTEMPTS; attempt += 1) {
      const candidate = createOrderCode();
      if (!orders.some((order) => order.orderCode === candidate)) {
        orderCode = candidate;
        break;
      }
    }
    if (!orderCode) {
      return { ok: false, error: 'Could not create a unique order code. Please try again.' };
    }

    const order = {
      orderCode,
      listingId: listing.id,
      itemName: listing.itemName,
      businessName: listing.businessName,
      totalSen: listing.priceSen,
      collectBefore: listing.collectBefore,
      createdAt: now().toISOString(),
    };
    orders.push(order);
    save();
    return { ok: true, order: { ...order } };
  }

  return {
    getBusinesses,
    getListings,
    getListing,
    publishListing,
    createOrder,
    getOrder,
  };
}
