import { createStore, loadSeedData } from './store.js';
import {
  renderBrowse,
  renderBusinessForm,
  renderItem,
  renderLoadError,
  renderPay,
  renderQr,
  renderSplash,
} from './screens.js';

const LOAD_ERROR_MESSAGE =
  "We couldn't load the LastBite prototype data. Run the site through the local development server and refresh.";
const UNAVAILABLE_MESSAGE = 'That listing is no longer available.';
const SPLASH_DURATION_MS = 1200;
const SITE_BASE_PATH = new URL('../', document.baseURI).pathname;

const state = {
  screen: 'splash',
  listingId: null,
  orderCode: null,
  formValues: {},
  formErrors: {},
  payError: '',
  browseNotice: '',
};

const appRoot = document.getElementById('app');
const screenRoot = document.getElementById('screen-root');
const roleSwitch = document.getElementById('role-switch');
const customerButton = roleSwitch?.querySelector('[data-action="show-browse"]') ?? null;
const businessButton = roleSwitch?.querySelector('[data-action="show-business"]') ?? null;

let store = null;

function updateChrome() {
  if (!roleSwitch) return;
  roleSwitch.hidden = state.screen === 'splash';
  const customerActive = ['browse', 'item', 'pay', 'qr'].includes(state.screen);
  const businessActive = state.screen === 'business';
  customerButton?.setAttribute('aria-pressed', String(customerActive));
  businessButton?.setAttribute('aria-pressed', String(businessActive));
}

function showLoadError(message) {
  if (roleSwitch) roleSwitch.hidden = true;
  customerButton?.setAttribute('aria-pressed', 'false');
  businessButton?.setAttribute('aria-pressed', 'false');
  if (screenRoot) {
    screenRoot.innerHTML = renderLoadError(message);
    screenRoot.scrollTop = 0;
    const heading = screenRoot.querySelector('h1');
    if (heading) heading.focus({ preventScroll: true });
  }
}

function drawQr(order) {
  if (!screenRoot) return;
  let fallenBack = false;

  function showQrFallback() {
    if (fallenBack) return;
    const frame = screenRoot.querySelector('.qr-frame');
    if (!frame) return;
    fallenBack = true;
    frame.replaceChildren();
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = 'QR code could not be generated.';
    frame.appendChild(status);
  }

  const frame = screenRoot.querySelector('.qr-frame');
  if (!frame) return;
  const canvas = frame.querySelector('#qr-canvas');
  if (!canvas || typeof window.QRCode?.toCanvas !== 'function') {
    showQrFallback();
    return;
  }

  try {
    const result = window.QRCode.toCanvas(
      canvas,
      order.orderCode,
      { width: 200, margin: 1, color: { dark: '#1B4D2B', light: '#FFFFFF' } },
      (error) => {
        if (error) showQrFallback();
      },
    );
    Promise.resolve(result).catch(showQrFallback);
  } catch {
    showQrFallback();
  }
}

function goTo(screen, patch = {}) {
  if (!store || !screenRoot) return;
  Object.assign(state, patch, { screen });

  if (state.screen === 'item' || state.screen === 'pay') {
    if (!store.getListing(state.listingId)) {
      state.screen = 'browse';
      state.listingId = null;
      state.browseNotice = UNAVAILABLE_MESSAGE;
    }
  } else if (state.screen === 'qr') {
    if (!store.getOrder(state.orderCode)) {
      state.screen = 'browse';
      state.browseNotice = UNAVAILABLE_MESSAGE;
    }
  }

  let html;
  switch (state.screen) {
    case 'splash':
      html = renderSplash();
      break;
    case 'browse':
      html = renderBrowse(store.getListings(), state.browseNotice, SITE_BASE_PATH);
      break;
    case 'item':
      html = renderItem(store.getListing(state.listingId), SITE_BASE_PATH);
      break;
    case 'pay':
      html = renderPay(store.getListing(state.listingId), state.payError, SITE_BASE_PATH);
      break;
    case 'qr': {
      const order = store.getOrder(state.orderCode);
      html = renderQr(
        order,
        order ? store.getListing(order.listingId) : null,
        SITE_BASE_PATH,
      );
      break;
    }
    case 'business':
      html = renderBusinessForm(
        store.getBusinesses(),
        state.formValues,
        state.formErrors,
      );
      break;
    default:
      state.screen = 'browse';
      html = renderBrowse(store.getListings(), state.browseNotice, SITE_BASE_PATH);
      break;
  }

  screenRoot.innerHTML = html;
  screenRoot.scrollTop = 0;
  updateChrome();

  const heading = screenRoot.querySelector('h1');
  if (heading) heading.focus({ preventScroll: true });

  if (state.screen === 'qr') {
    const order = store.getOrder(state.orderCode);
    if (order) drawQr(order);
  }
}

function handleAction(action, target) {
  if (!store) return;

  switch (action) {
    case 'show-browse':
      goTo('browse', {
        listingId: null,
        payError: '',
        browseNotice: '',
        formValues: {},
        formErrors: {},
      });
      break;
    case 'show-business':
      if (state.screen !== 'business') {
        goTo('business', { formValues: {}, formErrors: {} });
      }
      break;
    case 'open-item': {
      const listing = store.getListing(target.dataset.id);
      if (listing) {
        goTo('item', { listingId: listing.id, browseNotice: '' });
      } else {
        goTo('browse', { browseNotice: UNAVAILABLE_MESSAGE });
      }
      break;
    }
    case 'place-order':
      if (store.getListing(state.listingId)) {
        goTo('pay', { payError: '' });
      }
      break;
    case 'back-to-item':
      if (store.getListing(state.listingId)) {
        goTo('item');
      }
      break;
    case 'pay-now': {
      if (state.screen !== 'pay') break;
      const result = store.createOrder(state.listingId);
      if (result.ok) {
        goTo('qr', { orderCode: result.order.orderCode, payError: '' });
      } else {
        goTo('pay', { payError: result.error });
      }
      break;
    }
    default:
      break;
  }
}

if (appRoot) {
  appRoot.addEventListener('click', (event) => {
    const target =
      event.target instanceof Element ? event.target.closest('[data-action]') : null;
    if (!target) return;
    handleAction(target.dataset.action, target);
  });
}

if (screenRoot) {
  screenRoot.addEventListener(
    'error',
    (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      const fallback = image.dataset.fallback;
      if (!fallback) return;
      if (image.getAttribute('src') !== fallback) {
        image.src = fallback;
      } else {
        image.classList.add('image-missing');
      }
    },
    true,
  );

  screenRoot.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.id !== 'listing-form') return;
    event.preventDefault();
    if (!store) return;

    const formData = new FormData(form);
    const readValue = (name) => {
      const value = formData.get(name);
      return typeof value === 'string' ? value : '';
    };
    const values = {
      businessId: readValue('businessId'),
      itemName: readValue('itemName'),
      originalPrice: readValue('originalPrice'),
      price: readValue('price'),
      collectBefore: readValue('collectBefore'),
    };

    const result = store.publishListing(values);
    if (!result.ok) {
      goTo('business', { formValues: values, formErrors: result.errors });
      const firstInvalid = screenRoot.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    goTo('browse', {
      listingId: null,
      payError: '',
      browseNotice: '',
      formValues: {},
      formErrors: {},
    });
  });
}

async function init() {
  try {
    const { businesses, listings } = await loadSeedData();
    store = createStore({ businesses, seedListings: listings });
  } catch {
    showLoadError(LOAD_ERROR_MESSAGE);
    return;
  }

  const requestedId = new URLSearchParams(window.location.search).get('listing');
  if (typeof requestedId === 'string' && requestedId.length > 0) {
    const found = store.getListing(requestedId);
    if (found) {
      goTo('item', { listingId: found.id, browseNotice: '' });
    } else {
      goTo('browse', { browseNotice: UNAVAILABLE_MESSAGE });
    }
    return;
  }

  goTo('splash');
  window.setTimeout(() => {
    if (state.screen === 'splash') goTo('browse');
  }, SPLASH_DURATION_MS);
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const scope = new URL('./', document.baseURI);
  navigator.serviceWorker
    .register(new URL('sw.js', scope), { scope: scope.href })
    .catch(() => {});
}

init();
registerServiceWorker();
