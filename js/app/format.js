export const MAX_PRICE_SEN = 999999;

const PRICE_PATTERN = /^\d+(\.\d{1,2})?$/;

/**
 * Convert a price string in RM to integer sen.
 * @param {string} value
 * @returns {number | null}
 */
export function parsePriceToSen(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!PRICE_PATTERN.test(text)) return null;

  const sen = Math.round(Number(text) * 100);
  if (!Number.isFinite(sen) || sen < 0 || sen > MAX_PRICE_SEN) return null;
  return sen;
}

/**
 * @param {number} sen
 * @returns {string}
 */
export function formatMoney(sen) {
  return `RM ${(sen / 100).toFixed(2)}`;
}

/**
 * @param {string} hhmm
 * @returns {string}
 */
export function formatTime(hhmm) {
  const [hourText, minuteText] = hhmm.split(':');
  const hours = Number(hourText);
  return `${hours % 12 || 12}:${minuteText} ${hours < 12 ? 'AM' : 'PM'}`;
}

/**
 * @param {number} distanceM
 * @returns {string}
 */
export function formatDistance(distanceM) {
  return distanceM < 1000 ? `${distanceM} m` : `${(distanceM / 1000).toFixed(1)} km`;
}
