import { createStore, loadSeedData, STORAGE_KEY } from "./app/store.js";
import { formatDistance, formatMoney, formatTime } from "./app/format.js";
import { getListingImage } from "./listing-media.js";

const SITE_BASE_PATH = new URL("./", document.baseURI).pathname;
const toggle = document.querySelector(".menu-toggle");
const nav = document.getElementById("primary-nav");

if (toggle && nav) {
  const closeMenu = ({ returnFocus = false } = {}) => {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    if (returnFocus) {
      toggle.focus();
    }
  };

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      closeMenu({ returnFocus: true });
    }
  });
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "Bakery", label: "Bakeries" },
  { key: "Cafe", label: "Cafes" },
  { key: "Restaurant", label: "Restaurants" },
];

const preview = document.getElementById("marketplace-preview");
const filters = document.getElementById("marketplace-filters");
const status = document.getElementById("marketplace-status");
const message = document.getElementById("marketplace-message");
const list = document.getElementById("marketplace-list");
const heroSlot = document.getElementById("hero-listing-slot");

let activeFilter = "all";
let store = null;
let seed = null;

function buildListingCard(listing, { testId, imageLoading }) {
  const link = document.createElement("a");
  link.className = "listing-card";
  link.setAttribute("data-testid", testId);
  link.setAttribute("data-listing-id", listing.id);
  link.href = `app/index.html?listing=${encodeURIComponent(listing.id)}`;

  const media = document.createElement("span");
  media.className = "listing-card-media";

  const image = document.createElement("img");
  const imageData = getListingImage(listing, SITE_BASE_PATH);
  image.src = imageData.src;
  image.alt = "";
  image.width = imageData.width;
  image.height = imageData.height;
  image.loading = imageLoading;
  image.decoding = "async";
  media.appendChild(image);
  link.appendChild(media);

  const body = document.createElement("span");
  body.className = "listing-card-body";

  const itemName = document.createElement("span");
  itemName.className = "listing-card-item";
  itemName.textContent = listing.itemName;

  const businessName = document.createElement("span");
  businessName.className = "listing-card-business";
  businessName.textContent = listing.businessName;

  const meta = document.createElement("span");
  meta.className = "listing-card-meta";

  const distance = document.createElement("span");
  distance.className = "listing-card-distance";
  distance.textContent = formatDistance(listing.distanceM);

  const originalPrice = document.createElement("span");
  originalPrice.className = "listing-card-original";
  originalPrice.textContent = `Original ${formatMoney(listing.originalPriceSen)}`;

  const nowPrice = document.createElement("span");
  nowPrice.className = "listing-card-now";
  nowPrice.textContent = `Now ${formatMoney(listing.priceSen)}`;

  const collectBefore = document.createElement("span");
  collectBefore.className = "listing-card-time";
  collectBefore.textContent = `Collect before ${formatTime(listing.collectBefore)}`;

  meta.append(distance, originalPrice, nowPrice, collectBefore);

  const action = document.createElement("span");
  action.className = "listing-card-action";
  action.textContent = "View in app";

  body.append(itemName, businessName, meta, action);
  link.appendChild(body);

  return link;
}

function buildFilters() {
  filters.replaceChildren();
  for (const { key, label } of FILTERS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter-button";
    button.dataset.filter = key;
    button.textContent = label;
    button.setAttribute("aria-pressed", String(key === activeFilter));
    button.addEventListener("click", () => {
      activeFilter = key;
      render();
    });
    filters.appendChild(button);
  }
  filters.hidden = false;
}

function render() {
  const listings = store.getListings();

  heroSlot.replaceChildren();
  if (listings.length > 0) {
    heroSlot.appendChild(
      buildListingCard(listings[0], {
        testId: "hero-listing-card",
        imageLoading: "eager",
      }),
    );
  }

  for (const button of filters.querySelectorAll("button[data-filter]")) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
  }

  const visibleListings =
    activeFilter === "all"
      ? listings
      : listings.filter((listing) => listing.businessType === activeFilter);

  list.replaceChildren();
  for (const listing of visibleListings) {
    const item = document.createElement("li");
    item.className = "marketplace-item";
    item.appendChild(
      buildListingCard(listing, {
        testId: "listing-card",
        imageLoading: "lazy",
      }),
    );
    list.appendChild(item);
  }

  let statusText;
  if (listings.length === 0) {
    statusText = "No surplus food listed yet.";
  } else if (visibleListings.length === 0) {
    statusText = "No listings in this category right now.";
  } else {
    statusText = `Showing ${visibleListings.length} listing${visibleListings.length === 1 ? "" : "s"}`;
  }
  status.textContent = statusText;
  status.hidden = false;
}

function markReady() {
  preview.dataset.state = "ready";
  preview.setAttribute("aria-busy", "false");
  filters.hidden = false;
  status.hidden = false;
  message.hidden = true;
  message.textContent = "";
}

function showMarketplaceError() {
  preview.dataset.state = "error";
  preview.setAttribute("aria-busy", "false");
  filters.hidden = true;
  status.hidden = true;
  list.replaceChildren();
  heroSlot.replaceChildren();
  message.textContent = "Marketplace preview is unavailable right now.";
  message.hidden = false;
}

async function initMarketplace() {
  if (!preview || !filters || !status || !message || !list || !heroSlot) return;

  try {
    seed = await loadSeedData();
    store = createStore({ businesses: seed.businesses, seedListings: seed.listings });
    buildFilters();
    render();
    markReady();
  } catch {
    showMarketplaceError();
  }
}

window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  if (!seed) return;

  try {
    store = createStore({ businesses: seed.businesses, seedListings: seed.listings });
    render();
    markReady();
  } catch {
    showMarketplaceError();
  }
});

initMarketplace();
