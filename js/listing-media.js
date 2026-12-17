export const LISTING_IMAGE_WIDTH = 640;
export const LISTING_IMAGE_HEIGHT = 400;

const SEED_LISTING_IMAGES = {
  l1: 'assorted-bread-box.jpg',
  l2: 'cream-cheese-buns.jpg',
  l3: 'chicken-pesto-sandwich.jpg',
  l4: 'slice-of-cake.jpg',
  l5: 'nasi-lemak-ayam.jpg',
  l6: 'mee-goreng.jpg',
  l7: 'pastry-box.jpg',
  l8: 'student-set-meal.jpg',
  l9: 'nasi-campur.jpg',
  l10: 'aglio-olio-pasta.jpg',
  l11: 'assorted-kuih.jpg',
};

const KEYWORD_IMAGE_PRIORITY = [
  ['nasi lemak', 'nasi-lemak-ayam.jpg'],
  ['nasi campur', 'nasi-campur.jpg'],
  ['mee', 'mee-goreng.jpg'],
  ['aglio', 'aglio-olio-pasta.jpg'],
  ['pasta', 'aglio-olio-pasta.jpg'],
  ['sandwich', 'chicken-pesto-sandwich.jpg'],
  ['cake', 'slice-of-cake.jpg'],
  ['kuih', 'assorted-kuih.jpg'],
  ['bun', 'cream-cheese-buns.jpg'],
  ['croissant', 'pastry-box.jpg'],
  ['pastry', 'pastry-box.jpg'],
  ['bread', 'assorted-bread-box.jpg'],
  ['set meal', 'student-set-meal.jpg'],
];

const BUSINESS_TYPE_IMAGES = {
  Bakery: 'pastry-box.jpg',
  Cafe: 'slice-of-cake.jpg',
  Restaurant: 'nasi-campur.jpg',
};

const FALLBACK_IMAGE = 'assorted-bread-box.jpg';

function normalizeBasePath(basePath) {
  if (typeof basePath !== 'string' || basePath.trim() === '') return '/';
  const trimmed = basePath.trim();
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

/**
 * Resolve a listing to its local thumbnail asset.
 * @param {Pick<import('./app/store.js').ListingView, 'id' | 'itemName' | 'businessType'>} listing
 * @param {string} [basePath]
 * @returns {{ src: string, width: number, height: number }}
 */
export function getListingImage(listing, basePath = '/') {
  const id = typeof listing?.id === 'string' ? listing.id : '';
  const itemName = typeof listing?.itemName === 'string' ? listing.itemName.toLowerCase() : '';
  const businessType = typeof listing?.businessType === 'string' ? listing.businessType : '';

  let file;
  if (Object.prototype.hasOwnProperty.call(SEED_LISTING_IMAGES, id)) {
    file = SEED_LISTING_IMAGES[id];
  } else {
    const keywordMatch = KEYWORD_IMAGE_PRIORITY.find(([keyword]) => itemName.includes(keyword));
    if (keywordMatch) {
      file = keywordMatch[1];
    } else if (Object.prototype.hasOwnProperty.call(BUSINESS_TYPE_IMAGES, businessType)) {
      file = BUSINESS_TYPE_IMAGES[businessType];
    } else {
      file = FALLBACK_IMAGE;
    }
  }

  return {
    src: `${normalizeBasePath(basePath)}images/listings/${file}`,
    width: LISTING_IMAGE_WIDTH,
    height: LISTING_IMAGE_HEIGHT,
  };
}
