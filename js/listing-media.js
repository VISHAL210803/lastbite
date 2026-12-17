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
  ['nasi goreng', 'nasi-campur.jpg'],
  ['mee', 'mee-goreng.jpg'],
  ['noodle', 'mee-goreng.jpg'],
  ['ramen', 'mee-goreng.jpg'],
  ['udon', 'mee-goreng.jpg'],
  ['aglio', 'aglio-olio-pasta.jpg'],
  ['pasta', 'aglio-olio-pasta.jpg'],
  ['spaghetti', 'aglio-olio-pasta.jpg'],
  ['sandwich', 'chicken-pesto-sandwich.jpg'],
  ['chicken chop', 'nasi-lemak-ayam.jpg'],
  ['fried chicken', 'nasi-lemak-ayam.jpg'],
  ['chicken rice', 'nasi-lemak-ayam.jpg'],
  ['fried rice', 'nasi-campur.jpg'],
  ['chicken', 'nasi-lemak-ayam.jpg'],
  ['cake', 'slice-of-cake.jpg'],
  ['kuih', 'assorted-kuih.jpg'],
  ['bun', 'cream-cheese-buns.jpg'],
  ['croissant', 'pastry-box.jpg'],
  ['pastry', 'pastry-box.jpg'],
  ['bread', 'assorted-bread-box.jpg'],
  ['set meal', 'student-set-meal.jpg'],
];

const FALLBACK_IMAGE = 'assorted-bread-box.jpg';

function normalizeBasePath(basePath) {
  if (typeof basePath !== 'string' || basePath.trim() === '') return '/';
  const trimmed = basePath.trim();
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

/**
 * Resolve a listing to its local thumbnail asset.
 * Seed IDs take precedence, then custom-name keywords. Unmatched names use the
 * neutral bread-box fallback rather than a potentially unrelated category photo.
 * @param {Pick<import('./app/store.js').ListingView, 'id' | 'itemName'>} listing
 * @param {string} [basePath]
 * @returns {{ src: string, width: number, height: number }}
 */
export function getListingImage(listing, basePath = '/') {
  const id = typeof listing?.id === 'string' ? listing.id : '';
  const itemName = typeof listing?.itemName === 'string' ? listing.itemName.toLowerCase() : '';

  let file;
  if (Object.prototype.hasOwnProperty.call(SEED_LISTING_IMAGES, id)) {
    file = SEED_LISTING_IMAGES[id];
  } else {
    const keywordMatch = KEYWORD_IMAGE_PRIORITY.find(([keyword]) => itemName.includes(keyword));
    file = keywordMatch ? keywordMatch[1] : FALLBACK_IMAGE;
  }

  return {
    src: `${normalizeBasePath(basePath)}images/listings/${file}`,
    width: LISTING_IMAGE_WIDTH,
    height: LISTING_IMAGE_HEIGHT,
  };
}
