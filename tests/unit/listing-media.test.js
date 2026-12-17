import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  LISTING_IMAGE_WIDTH,
  LISTING_IMAGE_HEIGHT,
  getListingImage,
} from '../../js/listing-media.js';

const root = new URL('../../', import.meta.url);
const expectedSeedFiles = {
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

function expectedResult(file) {
  return {
    src: `/images/listings/${file}`,
    width: 640,
    height: 400,
  };
}

test('exports the shared listing image dimensions', () => {
  assert.equal(LISTING_IMAGE_WIDTH, 640);
  assert.equal(LISTING_IMAGE_HEIGHT, 400);
});

test('prefixes listing image paths with a configurable base path', () => {
  const listing = { id: 'l3', itemName: 'Chicken pesto sandwich', businessType: 'Cafe' };
  assert.deepEqual(getListingImage(listing, '/lastbite/'), {
    src: '/lastbite/images/listings/chicken-pesto-sandwich.jpg',
    width: 640,
    height: 400,
  });
  assert.deepEqual(getListingImage(listing, '/lastbite'), {
    src: '/lastbite/images/listings/chicken-pesto-sandwich.jpg',
    width: 640,
    height: 400,
  });
  assert.deepEqual(getListingImage(listing, '/'), expectedResult('chicken-pesto-sandwich.jpg'));
  assert.deepEqual(getListingImage(listing, ''), expectedResult('chicken-pesto-sandwich.jpg'));
});

test('maps each seed ID to its own local listing image', () => {
  for (const [id, file] of Object.entries(expectedSeedFiles)) {
    assert.deepEqual(
      getListingImage({ id, itemName: '', businessType: '' }),
      expectedResult(file),
      id,
    );
  }

  assert.deepEqual(
    getListingImage({ id: 'l5', itemName: 'Slice of cake', businessType: 'Cafe' }),
    expectedResult('nasi-lemak-ayam.jpg'),
  );
});

test('every seed target file exists under the project root and is non-empty', () => {
  for (const file of Object.values(expectedSeedFiles)) {
    const filePath = fileURLToPath(new URL(`images/listings/${file}`, root));
    assert.equal(existsSync(filePath), true, `${file} should exist`);
    assert.ok(statSync(filePath).size > 0, `${file} should be non-empty`);
  }
});

test('keyword matching is case-insensitive and follows the approved priority', () => {
  const cases = [
    ['Nasi Lemak Ayam', 'nasi-lemak-ayam.jpg'],
    ['NASI CAMPUR special', 'nasi-campur.jpg'],
    ['Mee Goreng Mamak', 'mee-goreng.jpg'],
    ['Aglio Olio', 'aglio-olio-pasta.jpg'],
    ['Pasta box', 'aglio-olio-pasta.jpg'],
    ['Chicken Pesto Sandwich', 'chicken-pesto-sandwich.jpg'],
    ['Slice of Cake', 'slice-of-cake.jpg'],
    ['Assorted Kuih', 'assorted-kuih.jpg'],
    ['Cream Cheese Bun', 'cream-cheese-buns.jpg'],
    ['Croissant box', 'pastry-box.jpg'],
    ['Pastry box', 'pastry-box.jpg'],
    ['Assorted Bread Box', 'assorted-bread-box.jpg'],
    ['Student Set Meal', 'student-set-meal.jpg'],
  ];

  for (const [itemName, file] of cases) {
    assert.deepEqual(
      getListingImage({ id: 'custom-test', itemName, businessType: 'Unknown' }),
      expectedResult(file),
      itemName,
    );
  }

  const priorityCases = [
    ['Nasi lemak with mee', 'nasi-lemak-ayam.jpg'],
    ['Nasi campur with mee', 'nasi-campur.jpg'],
    ['Mee with pasta', 'mee-goreng.jpg'],
    ['Aglio pasta sandwich', 'aglio-olio-pasta.jpg'],
    ['Sandwich and cake', 'chicken-pesto-sandwich.jpg'],
    ['Cake with kuih', 'slice-of-cake.jpg'],
    ['Kuih bun', 'assorted-kuih.jpg'],
    ['Bun croissant', 'cream-cheese-buns.jpg'],
    ['Croissant bread', 'pastry-box.jpg'],
    ['Bread set meal', 'assorted-bread-box.jpg'],
  ];

  for (const [itemName, file] of priorityCases) {
    assert.deepEqual(
      getListingImage({ id: 'custom-priority', itemName, businessType: 'Bakery' }),
      expectedResult(file),
      itemName,
    );
  }
});

test('maps Chicken Chop Set and common custom food names to appropriate local photos', () => {
  const cases = [
    ['Chicken Chop Set', 'Cafe', 'nasi-lemak-ayam.jpg'],
    ['Chicken Chop', 'Restaurant', 'nasi-lemak-ayam.jpg'],
    ['Fried Chicken', 'Cafe', 'nasi-lemak-ayam.jpg'],
    ['Chicken Rice', 'Cafe', 'nasi-lemak-ayam.jpg'],
    ['Fried Rice', 'Cafe', 'nasi-campur.jpg'],
    ['Noodles', 'Cafe', 'mee-goreng.jpg'],
    ['Chicken Pesto Sandwich', 'Cafe', 'chicken-pesto-sandwich.jpg'],
    ['Slice of Cake', 'Restaurant', 'slice-of-cake.jpg'],
    ['Croissant box', 'Restaurant', 'pastry-box.jpg'],
  ];

  for (const [itemName, businessType, file] of cases) {
    assert.deepEqual(
      getListingImage({ id: 'custom-food', itemName, businessType }),
      expectedResult(file),
      `${itemName} (${businessType})`,
    );
  }
});

test('uses the neutral bread-box fallback for unknown names without unrelated category fallbacks', () => {
  for (const businessType of ['Bakery', 'Cafe', 'Restaurant', 'Food truck']) {
    assert.deepEqual(
      getListingImage({ id: 'custom-unknown', itemName: 'Mystery box', businessType }),
      expectedResult('assorted-bread-box.jpg'),
      businessType,
    );
  }

  const savouryUnknown = getListingImage({
    id: 'custom-savoury',
    itemName: 'Grilled Fish',
    businessType: 'Cafe',
  });
  assert.equal(savouryUnknown.src, '/images/listings/assorted-bread-box.jpg');
  assert.notEqual(savouryUnknown.src, '/images/listings/slice-of-cake.jpg');
});
