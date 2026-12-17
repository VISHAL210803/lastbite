import { formatDistance, formatMoney, formatTime } from './format.js';
import { getListingImage } from '../listing-media.js';

/**
 * Escape text for safe interpolation into HTML text and attribute contexts.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderListingPhoto(
  imageListing,
  { itemName, businessName, className, loading = '', basePath = '/' },
) {
  const image = getListingImage(imageListing, basePath);
  const fallback = getListingImage({ id: '', itemName: '', businessType: '' }, basePath);
  const alt = `${itemName} from ${businessName}`;
  const loadingAttribute = loading ? ` loading="${loading}"` : '';
  return `<img class="${className}" src="${escapeHtml(image.src)}" width="${image.width}" height="${image.height}" alt="${escapeHtml(alt)}"${loadingAttribute} decoding="async" data-fallback="${escapeHtml(fallback.src)}" />`;
}

/**
 * @returns {string}
 */
export function renderSplash() {
  return `
    <section class="screen screen--splash">
      <div class="splash-shape splash-shape--top" aria-hidden="true"></div>
      <div class="splash-shape splash-shape--bottom" aria-hidden="true"></div>
      <h1 class="screen-title splash-title" tabindex="-1">LastBite</h1>
      <p class="splash-tagline">Good Food. Less Waste.</p>
    </section>
  `;
}

/**
 * @param {import('./store.js').ListingView[]} listings
 * @param {string} [notice]
 * @returns {string}
 */
export function renderBrowse(listings, notice = '', basePath = '/') {
  const noticeMarkup =
    notice.length > 0
      ? `<p role="alert" class="form-alert browse-notice">${escapeHtml(notice)}</p>`
      : '';

  const cards = listings
    .map(
      (listing) => `
        <button
          type="button"
          class="listing-card"
          data-action="open-item"
          data-id="${escapeHtml(listing.id)}"
        >
          ${renderListingPhoto(listing, {
            itemName: listing.itemName,
            businessName: listing.businessName,
            className: 'listing-card__image',
            loading: 'lazy',
            basePath,
          })}
          <span class="listing-card__item">${escapeHtml(listing.itemName)}</span>
          <span class="listing-card__business">${escapeHtml(listing.businessName)}</span>
          <span class="listing-card__distance">${escapeHtml(formatDistance(listing.distanceM))}</span>
          <span class="listing-card__original">Original ${escapeHtml(formatMoney(listing.originalPriceSen))}</span>
          <span class="listing-card__now">Now ${escapeHtml(formatMoney(listing.priceSen))}</span>
          <span class="listing-card__time">Collect before ${escapeHtml(formatTime(listing.collectBefore))}</span>
        </button>
      `,
    )
    .join('');

  const listContent =
    listings.length > 0 ? cards : '<p class="empty-state">No surplus food listed yet.</p>';

  return `
    <section class="screen">
      <h1 class="screen-title" tabindex="-1">Browse</h1>
      ${noticeMarkup}
      <p class="location-pill">Near MSU Shah Alam</p>
      <div id="listing-list" class="listing-list">${listContent}</div>
    </section>
  `;
}

/**
 * @param {import('./store.js').ListingView} listing
 * @returns {string}
 */
export function renderItem(listing, basePath = '/') {
  return `
    <section class="screen">
      <button type="button" class="back-button" data-action="show-browse">Back to browse</button>
      <h1 class="screen-title item-title" tabindex="-1">${escapeHtml(listing.itemName)}</h1>
      ${renderListingPhoto(listing, {
        itemName: listing.itemName,
        businessName: listing.businessName,
        className: 'item-photo',
        basePath,
      })}
      <div class="detail-card">
        <p class="detail-business">${escapeHtml(listing.businessName)}</p>
        <p class="detail-distance">${escapeHtml(formatDistance(listing.distanceM))}</p>
        <p class="detail-original">Original ${escapeHtml(formatMoney(listing.originalPriceSen))}</p>
        <p class="detail-now">Now ${escapeHtml(formatMoney(listing.priceSen))}</p>
        <p class="detail-time">Collect before ${escapeHtml(formatTime(listing.collectBefore))}</p>
      </div>
      <button type="button" class="primary-button" data-action="place-order">Place order</button>
    </section>
  `;
}

/**
 * @param {import('./store.js').ListingView} listing
 * @param {string} [error]
 * @returns {string}
 */
export function renderPay(listing, error = '', basePath = '/') {
  const errorMarkup =
    error.length > 0 ? `<p role="alert" class="form-alert">${escapeHtml(error)}</p>` : '';

  return `
    <section class="screen">
      <button type="button" class="back-button" data-action="back-to-item">Back to item</button>
      <h1 class="screen-title" tabindex="-1">Pay</h1>
      ${errorMarkup}
      ${renderListingPhoto(listing, {
        itemName: listing.itemName,
        businessName: listing.businessName,
        className: 'pay-thumb',
        basePath,
      })}
      <dl class="pay-summary">
        <div class="summary-row">
          <dt>Item</dt>
          <dd>${escapeHtml(listing.itemName)}</dd>
        </div>
        <div class="summary-row">
          <dt>Business</dt>
          <dd>${escapeHtml(listing.businessName)}</dd>
        </div>
        <div class="summary-row">
          <dt>Original price</dt>
          <dd>${escapeHtml(formatMoney(listing.originalPriceSen))}</dd>
        </div>
        <div class="summary-row">
          <dt>Discounted price</dt>
          <dd>${escapeHtml(formatMoney(listing.priceSen))}</dd>
        </div>
        <div class="summary-row summary-row--total">
          <dt>Total</dt>
          <dd data-testid="order-total">${escapeHtml(formatMoney(listing.priceSen))}</dd>
        </div>
      </dl>
      <button type="button" class="primary-button" data-action="pay-now">Pay now</button>
    </section>
  `;
}

/**
 * @param {import('./store.js').Order} order
 * @param {import('./store.js').ListingView | null} [listing]
 * @returns {string}
 */
export function renderQr(order, listing = null, basePath = '/') {
  const escapedCode = escapeHtml(order.orderCode);
  const imageListing =
    listing ?? { id: order.listingId, itemName: order.itemName, businessType: '' };
  return `
    <section class="screen screen--qr">
      <h1 class="screen-title" tabindex="-1">Collection QR</h1>
      <div class="qr-item-preview">
        ${renderListingPhoto(imageListing, {
          itemName: order.itemName,
          businessName: order.businessName,
          className: 'qr-thumb',
          basePath,
        })}
        <div class="qr-item-meta">
          <p class="qr-item-name">${escapeHtml(order.itemName)}</p>
          <p class="qr-item-business">${escapeHtml(order.businessName)}</p>
        </div>
      </div>
      <div class="qr-frame">
        <canvas
          id="qr-canvas"
          width="200"
          height="200"
          role="img"
          aria-label="Collection QR code for order ${escapedCode}"
        ></canvas>
      </div>
      <div class="order-code-block">
        <p class="order-code-label">Order code</p>
        <p class="order-code" data-testid="order-code">${escapedCode}</p>
      </div>
      <p class="qr-time">Collect before ${escapeHtml(formatTime(order.collectBefore))}</p>
      <p class="qr-message">Less waste. More meals. Happier communities.</p>
    </section>
  `;
}

/**
 * @param {import('./store.js').Business[]} businesses
 * @param {Partial<import('./store.js').ListingFormValues>} [values]
 * @param {import('./store.js').ListingErrors} [errors]
 * @returns {string}
 */
export function renderBusinessForm(businesses, values = {}, errors = {}) {
  const safeValues = values ?? {};
  const safeErrors = errors ?? {};
  const selectedBusinessId = safeValues.businessId ?? '';
  const hasSelectedBusiness = businesses.some(
    (business) => String(business.id) === String(selectedBusinessId),
  );
  const placeholderSelected = hasSelectedBusiness ? '' : ' selected';

  const errorAttributes = (name) =>
    safeErrors[name]
      ? ` aria-invalid="true" aria-describedby="error-${name}"`
      : '';
  const errorMessage = (name) =>
    safeErrors[name]
      ? `<p class="field-error" id="error-${name}">${escapeHtml(safeErrors[name])}</p>`
      : '';
  const fieldValue = (name) => escapeHtml(safeValues[name] ?? '');

  const businessOptions = businesses
    .map((business) => {
      const selected =
        String(business.id) === String(selectedBusinessId) ? ' selected' : '';
      return `<option value="${escapeHtml(business.id)}"${selected}>${escapeHtml(business.name)}</option>`;
    })
    .join('');

  return `
    <section class="screen">
      <h1 class="screen-title" tabindex="-1">List surplus food</h1>
      <form id="listing-form" class="business-form" novalidate>
        <div class="form-field">
          <label for="businessId">Business</label>
          <select id="businessId" name="businessId"${errorAttributes('businessId')}>
            <option value=""${placeholderSelected}>Choose a business</option>
            ${businessOptions}
          </select>
          ${errorMessage('businessId')}
        </div>
        <div class="form-field">
          <label for="itemName">Item name</label>
          <input
            type="text"
            id="itemName"
            name="itemName"
            maxlength="120"
            value="${fieldValue('itemName')}"${errorAttributes('itemName')}
          />
          ${errorMessage('itemName')}
        </div>
        <div class="form-field">
          <label for="originalPrice">Original price (RM)</label>
          <input
            type="text"
            id="originalPrice"
            name="originalPrice"
            inputmode="decimal"
            autocomplete="off"
            value="${fieldValue('originalPrice')}"${errorAttributes('originalPrice')}
          />
          ${errorMessage('originalPrice')}
        </div>
        <div class="form-field">
          <label for="price">Selling price (RM)</label>
          <input
            type="text"
            id="price"
            name="price"
            inputmode="decimal"
            autocomplete="off"
            value="${fieldValue('price')}"${errorAttributes('price')}
          />
          ${errorMessage('price')}
        </div>
        <div class="form-field">
          <label for="collectBefore">Expiry time</label>
          <input
            type="time"
            id="collectBefore"
            name="collectBefore"
            value="${fieldValue('collectBefore')}"${errorAttributes('collectBefore')}
          />
          ${errorMessage('collectBefore')}
        </div>
        <button type="submit" class="primary-button">Publish</button>
      </form>
    </section>
  `;
}

/**
 * @param {string} message
 * @returns {string}
 */
export function renderLoadError(message) {
  return `
    <section class="screen">
      <h1 class="screen-title" tabindex="-1">LastBite</h1>
      <p role="alert" class="form-alert">${escapeHtml(message)}</p>
    </section>
  `;
}
