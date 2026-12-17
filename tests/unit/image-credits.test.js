import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);

const expectedEditorial = [
  'images/editorial/hero-rescue-spread.jpg',
  'images/editorial/bakery-counter-closing.jpg',
  'images/editorial/unsold-bread-end-of-day.jpg',
  'images/editorial/students-sharing-meal.jpg',
  'images/editorial/budget-takeaway-meal.jpg',
  'images/editorial/local-baker-hands.jpg',
  'images/editorial/market-still-life.jpg',
  'images/editorial/shared-table-bags.jpg',
];

const expectedListings = [
  'images/listings/assorted-bread-box.jpg',
  'images/listings/cream-cheese-buns.jpg',
  'images/listings/chicken-pesto-sandwich.jpg',
  'images/listings/slice-of-cake.jpg',
  'images/listings/nasi-lemak-ayam.jpg',
  'images/listings/mee-goreng.jpg',
  'images/listings/pastry-box.jpg',
  'images/listings/student-set-meal.jpg',
  'images/listings/nasi-campur.jpg',
  'images/listings/aglio-olio-pasta.jpg',
  'images/listings/assorted-kuih.jpg',
];

const expectedPaths = [...expectedEditorial, ...expectedListings];
const expectedHeader =
  '| Local file | Intended use | Photographer | Source page | Licence | Licence URL | Retrieved | Original dimensions | Local dimensions | Modifications | Alt text |';

test('every expected local JPEG exists, is non-empty and has JPEG magic bytes', () => {
  for (const relativePath of expectedPaths) {
    const filePath = fileURLToPath(new URL(relativePath, root));
    assert.equal(existsSync(filePath), true, `${relativePath} should exist`);
    const bytes = readFileSync(filePath);
    assert.ok(bytes.length > 0, `${relativePath} should be non-empty`);
    assert.deepEqual(
      [...bytes.subarray(0, 3)],
      [0xff, 0xd8, 0xff],
      `${relativePath} should start with JPEG bytes`,
    );
  }
});

test('no extra JPEG files exist under the editorial or listings directories', () => {
  for (const directory of ['images/editorial', 'images/listings']) {
    const directoryPath = fileURLToPath(new URL(`${directory}/`, root));
    assert.equal(existsSync(directoryPath), true, `${directory} should exist`);
    const actual = readdirSync(directoryPath)
      .filter((name) => name.toLowerCase().endsWith('.jpg'))
      .sort();
    const expected = expectedPaths
      .filter((relativePath) => relativePath.startsWith(`${directory}/`))
      .map((relativePath) => relativePath.slice(directory.length + 1))
      .sort();
    assert.deepEqual(actual, expected, directory);
  }
});

test('IMAGE_CREDITS.md records complete provenance for all 19 images', () => {
  const creditsPath = fileURLToPath(new URL('docs/IMAGE_CREDITS.md', root));
  assert.equal(existsSync(creditsPath), true, 'docs/IMAGE_CREDITS.md should exist');
  const contents = readFileSync(creditsPath, 'utf8');
  const lines = contents.split(/\r?\n/);
  assert.ok(lines.includes(expectedHeader), 'credits table header should match the approved columns');

  const rowsByPath = new Map();
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) continue;
    const cells = trimmed
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());
    if (cells.length === 0 || !cells[0].startsWith('`images/')) continue;
    const match = /^`(images\/[^`]+\.jpg)`$/.exec(cells[0]);
    if (!match) continue;
    const pathKey = match[1];
    const existing = rowsByPath.get(pathKey) ?? [];
    existing.push(cells);
    rowsByPath.set(pathKey, existing);
  }

  assert.deepEqual([...rowsByPath.keys()].sort(), [...expectedPaths].sort());

  for (const relativePath of expectedPaths) {
    const rows = rowsByPath.get(relativePath);
    assert.equal(rows.length, 1, `${relativePath} should have exactly one row`);
    const cells = rows[0];
    assert.equal(cells.length, 11, `${relativePath} should have 11 cells`);
    assert.equal(cells[0], `\`${relativePath}\``, `${relativePath} local file cell`);

    for (const cell of cells) {
      assert.ok(cell.length > 0, `${relativePath} should have no empty cells`);
      assert.doesNotMatch(cell, /(TODO|TBD|PLACEHOLDER)/, `${relativePath} has placeholder text`);
    }

    const [, , photographer, source, licence, licenceUrl, retrieved, originalDimensions, localDimensions, modifications, altText] = cells;
    assert.equal(photographer.length > 0, true, `${relativePath} photographer`);
    assert.match(
      source,
      /^https:\/\/(www\.pexels\.com\/photo\/|unsplash\.com\/photos\/)/,
      `${relativePath} source page`,
    );
    assert.ok(
      licence === 'Pexels License' || licence === 'Unsplash License',
      `${relativePath} licence`,
    );
    if (licence === 'Pexels License') {
      assert.equal(licenceUrl, 'https://www.pexels.com/license/', `${relativePath} licence URL`);
    } else {
      assert.equal(licenceUrl, 'https://unsplash.com/license', `${relativePath} licence URL`);
    }
    assert.match(retrieved, /^\d{4}-\d{2}-\d{2}$/, `${relativePath} retrieved date`);
    assert.match(originalDimensions, /^\d+×\d+$/, `${relativePath} original dimensions`);
    assert.match(localDimensions, /^\d+×\d+$/, `${relativePath} local dimensions`);
    assert.ok(modifications.length > 0, `${relativePath} modifications`);

    if (relativePath.startsWith('images/listings/')) {
      assert.equal(localDimensions, '640×400', `${relativePath} local dimensions`);
      assert.equal(altText, 'Decorative (alt="")', `${relativePath} alt text`);
    } else {
      assert.ok(altText.length > 0 && altText !== 'Decorative (alt="")', `${relativePath} alt text`);
    }
  }
});
