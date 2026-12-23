// src/js/user-ui.js
import { Store, getEffectivePrice } from "./store.js";
import { Auth } from "./auth.js";
import { Validators } from "./validators.js";

const CATEGORIES = [
  "All",
  "Starters",
  "Mains",
  "BBQ & Grills",
  "Desserts",
  "Beverages",
];
const THEME_KEY = "restro_theme_v1";

let selectedCategory = "All";
let searchQuery = "";
let currentTheme =
  localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
let toastTimer = null;
let shouldAnimateMenuCards = true;

// null = checkout uses full cart; object = single-item "Order Now" mode
let directOrderItem = null;

// Gulgasht Colony, Multan, Punjab, Pakistan
const GULGASHT_MULTAN = { lat: 30.2225, lng: 71.4718 };
const MULTAN_BOUNDS = {
  minLat: 30.08,
  maxLat: 30.33,
  minLng: 71.33,
  maxLng: 71.63,
};
//
let selectedCoords = { ...GULGASHT_MULTAN };
let pinInsideMultan = true;
let checkoutMap = null;
let checkoutMarker = null;

const els = {
  pageBody: document.getElementById("pageBody"),
  mainHeader: document.getElementById("mainHeader"),
  mobileSubBar: document.getElementById("mobileSubBar"),
  mobileSignupLink: document.getElementById("mobileSignupLink"),
  navBrandName: document.getElementById("navBrandName"),
  navSubtitle: document.getElementById("navSubtitle"),
  desktopNav: document.getElementById("desktopNav"),
  navLoginBtn: document.getElementById("navLoginBtn"),
  navSignupBtn: document.getElementById("navSignupBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  themeIcon: document.getElementById("themeIcon"),
  themeLabel: document.getElementById("themeLabel"),
  cartToast: document.getElementById("cartToast"),
  cartToastText: document.getElementById("cartToastText"),
  heroSection: document.getElementById("heroSection"),
  storySection: document.getElementById("story-section"),
  storyBadgeCard: document.getElementById("storyBadgeCard"),
  storyHeading: document.getElementById("storyHeading"),
  storyBody: document.getElementById("storyBody"),
  featureCard1: document.getElementById("featureCard1"),
  featureCard2: document.getElementById("featureCard2"),
  menuHeading: document.getElementById("menuHeading"),
  menuSubheading: document.getElementById("menuSubheading"),
  locationSection: document.getElementById("location-section"),
  locationHeading: document.getElementById("locationHeading"),
  locationBody: document.getElementById("locationBody"),
  locationMeta: document.getElementById("locationMeta"),
  mainFooter: document.getElementById("mainFooter"),
  footerBrandTitle: document.getElementById("footerBrandTitle"),
  footerBrandText: document.getElementById("footerBrandText"),
  footerContactCol: document.getElementById("footerContactCol"),
  activeOrderDot: document.getElementById("activeOrderDot"),
  mobileOrderDot: document.getElementById("mobileOrderDot"),
  mobileOrderBar: document.getElementById("mobileOrderBar"),
  mobileOpenCartBtn: document.getElementById("mobileOpenCartBtn"),
  mobileCartCount: document.getElementById("mobileCartCount"),
  mobileCartTotal: document.getElementById("mobileCartTotal"),
  userProfileBtn: document.getElementById("userProfileBtn"),
  userAvatarInitial: document.getElementById("userAvatarInitial"),
  userProfileName: document.getElementById("userProfileName"),
  guestAuthButtons: document.getElementById("guestAuthButtons"),
  profileBackdrop: document.getElementById("profileBackdrop"),
  profileDrawer: document.getElementById("profileDrawer"),
  closeProfileBtn: document.getElementById("closeProfileBtn"),
  profileDetailsCard: document.getElementById("profileDetailsCard"),
  userOrdersList: document.getElementById("userOrdersList"),
  userLogoutBtn: document.getElementById("userLogoutBtn"),
  openCartBtn: document.getElementById("openCartBtn"),
  closeCartBtn: document.getElementById("closeCartBtn"),
  cartBackdrop: document.getElementById("cartBackdrop"),
  cartDrawer: document.getElementById("cartDrawer"),
  drawerHeading: document.getElementById("drawerHeading"),
  showFullCartBtn: document.getElementById("showFullCartBtn"),
  directShowCartCount: document.getElementById("directShowCartCount"),
  cartCountBadge: document.getElementById("cartCountBadge"),
  cartEtaText: document.getElementById("cartEtaText"),
  cartItemsContainer: document.getElementById("cartItemsContainer"),
  cartSubtotal: document.getElementById("cartSubtotal"),
  cartDeliveryFee: document.getElementById("cartDeliveryFee"),
  cartGrandTotal: document.getElementById("cartGrandTotal"),
  checkoutForm: document.getElementById("checkoutForm"),
  placeOrderBtn: document.getElementById("placeOrderBtn"),
  pinLocationStatus: document.getElementById("pinLocationStatus"),
  useMyGpsBtn: document.getElementById("useMyGpsBtn"),
  orderSuccessBox: document.getElementById("orderSuccessBox"),
  orderSuccessDetails: document.getElementById("orderSuccessDetails"),
  whatsappConfirmLink: document.getElementById("whatsappConfirmLink"),
  trackCreatedOrderLink: document.getElementById("trackCreatedOrderLink"),
  categoryFilters: document.getElementById("categoryFilters"),
  menuGrid: document.getElementById("menuGrid"),
  menuSearchInput: document.getElementById("menuSearchInput"),
};

function showCartToast(message) {
  if (!els.cartToast || !els.cartToastText) return;
  els.cartToastText.textContent = message;
  els.cartToast.classList.remove("opacity-0", "-translate-y-2");
  els.cartToast.classList.add("opacity-100", "translate-y-0");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.cartToast.classList.remove("opacity-100", "translate-y-0");
    els.cartToast.classList.add("opacity-0", "-translate-y-2");
  }, 1800);
}

function pulseCartBadge() {
  if (!els.cartCountBadge) return;
  els.cartCountBadge.classList.add("scale-125");
  setTimeout(() => els.cartCountBadge.classList.remove("scale-125"), 200);
}

function initScrollReveals() {
  const targets = document.querySelectorAll(".qasr-reveal");
  if (!targets.length) return;
  if (typeof IntersectionObserver === "undefined") {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 },
  );
  targets.forEach((el) => observer.observe(el));
}

function isLight() {
  return currentTheme === "light";
}

function applyTheme() {
  const light = isLight();

  els.themeIcon.textContent = light ? "🌙" : "☀️";
  els.themeLabel.textContent = light ? "Dark" : "Light";

  els.pageBody.className = light
    ? "bg-[#FAF7F2] text-stone-900 min-h-screen flex flex-col transition-colors duration-300 selection:bg-amber-200"
    : "bg-[#0F0E0D] text-stone-100 min-h-screen flex flex-col transition-colors duration-300 selection:bg-amber-500/30 selection:text-amber-200";

  els.mainHeader.className = light
    ? "sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-stone-200 transition-colors duration-300"
    : "sticky top-0 z-30 bg-[#0F0E0D]/92 backdrop-blur-md border-b border-amber-500/15 transition-colors duration-300";

  els.navBrandName.className = light
    ? "font-serif text-sm sm:text-xl font-bold text-amber-800 tracking-wide sm:tracking-wider uppercase truncate transition-colors"
    : "font-serif text-sm sm:text-xl font-bold text-amber-400 tracking-wide sm:tracking-wider uppercase truncate transition-colors";

  els.navSubtitle.className = light
    ? "text-[10px] uppercase tracking-[0.24em] text-stone-500 hidden sm:block"
    : "text-[10px] uppercase tracking-[0.24em] text-stone-400 hidden sm:block";

  els.desktopNav.className = light
    ? "hidden lg:flex items-center gap-7 text-xs uppercase tracking-[0.2em] font-semibold text-stone-700"
    : "hidden lg:flex items-center gap-7 text-xs uppercase tracking-[0.2em] font-medium text-stone-300";

  els.themeToggleBtn.className = light
    ? "px-2.5 sm:px-3 py-2 rounded-full border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs font-semibold flex items-center gap-1.5 qasr-pressable cursor-pointer"
    : "px-2.5 sm:px-3 py-2 rounded-full border border-amber-500/30 bg-stone-900 hover:bg-stone-800 text-amber-300 text-xs font-semibold flex items-center gap-1.5 qasr-pressable cursor-pointer";

  els.navLoginBtn.className = light
    ? "px-2.5 sm:px-3.5 py-2 rounded-full border border-stone-300 hover:border-amber-700 text-[11px] sm:text-xs uppercase tracking-wider font-semibold text-stone-800 bg-white qasr-pressable"
    : "px-2.5 sm:px-3.5 py-2 rounded-full border border-stone-700 hover:border-amber-400/70 text-[11px] sm:text-xs uppercase tracking-wider font-semibold text-stone-200 qasr-pressable";

  els.navSignupBtn.className = light
    ? "hidden sm:inline-block px-3.5 py-2 rounded-full bg-amber-700 hover:bg-amber-600 text-xs uppercase tracking-wider font-semibold text-white qasr-pressable"
    : "hidden sm:inline-block px-3.5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 border border-amber-500/30 text-xs uppercase tracking-wider font-semibold text-amber-400 qasr-pressable";

  els.mobileSubBar.className = light
    ? "sm:hidden border-t border-stone-200 bg-[#F4EFE6] px-3 py-2 flex items-center justify-between text-[11px] text-stone-700"
    : "sm:hidden border-t border-stone-800/70 px-3 py-2 flex items-center justify-between text-[11px] text-stone-300";

  els.mobileSignupLink.className = light
    ? "text-amber-800 font-bold"
    : "text-amber-400 font-semibold";

  els.storySection.className = light
    ? "py-16 sm:py-20 bg-white border-b border-stone-200 transition-colors duration-300"
    : "py-16 sm:py-20 bg-[#141210] border-b border-amber-500/10 transition-colors duration-300";

  els.storyBadgeCard.className = light
    ? "hidden sm:block absolute -bottom-6 -right-6 bg-[#FAF7F2] border border-stone-200 rounded-2xl p-5 shadow-xl max-w-[220px]"
    : "hidden sm:block absolute -bottom-6 -right-6 bg-[#1B1815] border border-amber-500/30 rounded-2xl p-5 shadow-xl max-w-[220px]";

  els.storyHeading.className = light
    ? "font-serif text-2xl sm:text-5xl font-bold text-stone-900 leading-tight"
    : "font-serif text-2xl sm:text-5xl font-bold text-white leading-tight";

  els.storyBody.className = light
    ? "text-stone-600 text-sm sm:text-base leading-relaxed"
    : "text-stone-300 text-sm sm:text-base leading-relaxed";

  const cardSurface = light
    ? "p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border border-stone-200 transition-colors duration-300"
    : "p-4 sm:p-5 rounded-2xl bg-[#1A1714] border border-stone-800/90 transition-colors duration-300";
  els.featureCard1.className = cardSurface;
  els.featureCard2.className = cardSurface;

  els.menuHeading.className = light
    ? "font-serif text-3xl sm:text-5xl font-bold text-stone-900"
    : "font-serif text-3xl sm:text-5xl font-bold text-white";

  els.menuSubheading.className = light
    ? "text-xs sm:text-sm text-stone-600"
    : "text-xs sm:text-sm text-stone-400";

  els.menuSearchInput.className = light
    ? "w-full px-4 py-2.5 rounded-full bg-white border border-stone-300 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:border-amber-700 transition-colors"
    : "w-full px-4 py-2.5 rounded-full bg-[#181614] border border-stone-700 text-sm text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400 transition-colors";

  els.locationSection.className = light
    ? "bg-white border-t border-stone-200 py-16 sm:py-20 transition-colors duration-300"
    : "bg-[#141210] border-t border-amber-500/15 py-16 sm:py-20 transition-colors duration-300";

  els.locationHeading.className = light
    ? "font-serif text-2xl sm:text-4xl font-bold text-stone-900"
    : "font-serif text-2xl sm:text-4xl font-bold text-white";

  els.locationBody.className = light
    ? "text-stone-600 text-xs sm:text-sm leading-relaxed"
    : "text-stone-300 text-xs sm:text-sm leading-relaxed";

  els.locationMeta.className = light
    ? "pt-2 space-y-1.5 text-xs text-stone-500 border-t border-stone-200"
    : "pt-2 space-y-1.5 text-xs text-stone-400 border-t border-stone-800";

  els.mainFooter.className = light
    ? "bg-[#EFEAE0] text-stone-700 border-t border-stone-300 pb-20 sm:pb-0 transition-colors duration-300"
    : "bg-[#0A0908] text-stone-400 border-t border-amber-500/15 pb-20 sm:pb-0 transition-colors duration-300";
}

function formatPrice(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString()}`;
}

function isWithinMultanBounds(lat, lng) {
  return (
    lat >= MULTAN_BOUNDS.minLat &&
    lat <= MULTAN_BOUNDS.maxLat &&
    lng >= MULTAN_BOUNDS.minLng &&
    lng <= MULTAN_BOUNDS.maxLng
  );
}

async function detectAddressFromPin(lat, lng) {
  selectedCoords = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  const inBounds = isWithinMultanBounds(lat, lng);

  if (!inBounds) {
    pinInsideMultan = false;
    els.pinLocationStatus.textContent =
      "✕ Outside Multan! Delivery is only available inside Multan, Punjab, Pakistan.";
    els.pinLocationStatus.className = "text-[11px] text-rose-600 font-semibold";
    return;
  }

  pinInsideMultan = true;
  els.pinLocationStatus.textContent = "Detecting exact Multan street/area...";
  els.pinLocationStatus.className = "text-[11px] text-amber-700 font-medium";

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
    );
    const data = await res.json();
    const display = data.display_name || "";

    if (display && !/multan/i.test(display) && !inBounds) {
      pinInsideMultan = false;
      els.pinLocationStatus.textContent =
        "✕ Outside Multan! Move the pin inside Multan, Punjab, Pakistan.";
      els.pinLocationStatus.className =
        "text-[11px] text-rose-600 font-semibold";
      return;
    }

    const cleanAddress = display
      ? display.split(",").slice(0, 4).join(", ")
      : `Near (${selectedCoords.lat}, ${selectedCoords.lng}), Multan, Punjab, Pakistan`;

    document.getElementById("custAddress").value = cleanAddress;
    els.pinLocationStatus.textContent = `✓ Multan Location Detected: ${cleanAddress}`;
    els.pinLocationStatus.className =
      "text-[11px] text-emerald-700 font-medium";
  } catch {
    const fallback = `Pin (${selectedCoords.lat}, ${selectedCoords.lng}), Multan, Punjab, Pakistan`;
    if (!document.getElementById("custAddress").value) {
      document.getElementById("custAddress").value = fallback;
    }
    els.pinLocationStatus.textContent = `✓ Pinned in Multan (${selectedCoords.lat}, ${selectedCoords.lng})`;
    els.pinLocationStatus.className =
      "text-[11px] text-emerald-700 font-medium";
  }
}

function initMaps() {
  if (typeof window.L === "undefined") return;

  const storeMapEl = document.getElementById("storeLocationMap");
  if (storeMapEl && !storeMapEl.dataset.ready) {
    storeMapEl.dataset.ready = "true";
    const storeMap = window.L.map("storeLocationMap").setView(
      [GULGASHT_MULTAN.lat, GULGASHT_MULTAN.lng],
      15,
    );
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(storeMap);

    window.L.marker([GULGASHT_MULTAN.lat, GULGASHT_MULTAN.lng])
      .addTo(storeMap)
      .bindPopup(
        "<strong>Qasr-e-Dastarkhwan</strong><br>Gulgasht Colony, Multan, Punjab, Pakistan",
      )
      .openPopup();
  }

  const pinMapEl = document.getElementById("checkoutPinMap");
  if (pinMapEl && !checkoutMap) {
    checkoutMap = window.L.map("checkoutPinMap").setView(
      [GULGASHT_MULTAN.lat, GULGASHT_MULTAN.lng],
      13,
    );
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(checkoutMap);

    checkoutMarker = window.L.marker(
      [GULGASHT_MULTAN.lat, GULGASHT_MULTAN.lng],
      {
        draggable: true,
      },
    ).addTo(checkoutMap);

    checkoutMarker.on("dragend", () => {
      const pos = checkoutMarker.getLatLng();
      detectAddressFromPin(pos.lat, pos.lng);
    });

    checkoutMap.on("click", (e) => {
      checkoutMarker.setLatLng(e.latlng);
      detectAddressFromPin(e.latlng.lat, e.latlng.lng);
    });
  }
}

function renderProfileDrawer() {
  const user = Auth.getCurrentUser();
  if (!user) return;

  els.profileDetailsCard.innerHTML = `
    <p class="font-bold text-base text-stone-900">${user.name}</p>
    <p class="text-xs text-stone-600"><span class="font-semibold">Email:</span> ${user.email}</p>
    <p class="text-xs text-stone-600"><span class="font-semibold">Phone:</span> ${user.phone}</p>
    <p class="text-xs text-stone-600"><span class="font-semibold">Saved Address:</span> ${user.address}</p>
  `;

  const myOrders = Store.getOrdersByUserEmail(user.email);
  if (myOrders.length === 0) {
    els.userOrdersList.innerHTML = `<p class="text-xs text-stone-500 bg-stone-50 border border-stone-200 rounded-xl p-4">No orders placed under this account yet.</p>`;
    return;
  }

  els.userOrdersList.innerHTML = myOrders
    .map(
      (o) => `
      <div class="border border-stone-200 rounded-xl p-3.5 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-bold text-amber-700">#${o.orderId}</span>
          <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">${o.status}</span>
        </div>
        <p class="text-stone-600">${o.items.map((i) => `${i.qty}x ${i.name}`).join(", ")}</p>
        <div class="flex items-center justify-between pt-1 border-t border-stone-100">
          <span class="font-bold text-stone-900">${formatPrice(o.total)}</span>
          <a href="./track-order.html?id=${encodeURIComponent(o.orderId)}" class="text-amber-700 font-semibold hover:underline">
            Track Live →
          </a>
        </div>
      </div>`,
    )
    .join("");
}

function renderBrand() {
  const settings = Store.getSettings();
  document.title = `${settings.restaurantName} | Fine Dining & Online Ordering`;
  els.navBrandName.textContent = settings.restaurantName;
  els.footerBrandTitle.textContent = settings.restaurantName;
  els.footerBrandText.textContent = `Serving signature grills, slow-simmered karahis, and fragrant biryanis from Gulgasht Colony, Multan, Punjab, Pakistan.`;

  const lastOrderId = localStorage.getItem("restro_last_order_id");
  const lastOrder = lastOrderId ? Store.getOrderById(lastOrderId) : null;
  const hasActive =
    lastOrder && !["Delivered", "Cancelled"].includes(lastOrder.status);
  els.activeOrderDot.classList.toggle("hidden", !hasActive);
  els.mobileOrderDot.classList.toggle("hidden", !hasActive);

  const currentUser = Auth.getCurrentUser();
  if (currentUser) {
    els.userProfileBtn.classList.remove("hidden");
    els.userProfileBtn.classList.add("flex");
    els.guestAuthButtons.classList.add("hidden");
    els.mobileSignupLink.textContent = `My Orders (${currentUser.name.split(" ")[0]})`;
    els.mobileSignupLink.href = "#profile";
    els.userAvatarInitial.textContent = currentUser.name
      .charAt(0)
      .toUpperCase();
    els.userProfileName.textContent = currentUser.name.split(" ")[0];

    const nameEl = document.getElementById("custName");
    const phoneEl = document.getElementById("custPhone");
    const addrEl = document.getElementById("custAddress");
    if (nameEl && !nameEl.value) nameEl.value = currentUser.name;
    if (phoneEl && !phoneEl.value) phoneEl.value = currentUser.phone;
    if (addrEl && !addrEl.value) addrEl.value = currentUser.address;

    renderProfileDrawer();
  } else {
    els.userProfileBtn.classList.add("hidden");
    els.userProfileBtn.classList.remove("flex");
    els.guestAuthButtons.classList.remove("hidden");
    els.mobileSignupLink.textContent = "Create Account →";
    els.mobileSignupLink.href = "./auth.html?mode=signup";
  }
}

function renderCategories() {
  const light = isLight();
  els.categoryFilters.innerHTML = CATEGORIES.map((cat) => {
    const active = selectedCategory === cat;
    const inactiveClass = light
      ? "bg-white text-stone-700 border border-stone-300 hover:border-amber-700 hover:text-amber-800"
      : "bg-[#181614] text-stone-300 border border-stone-800 hover:border-amber-500/50 hover:text-amber-300";
    return `
      <button type="button" data-category="${cat}"
        class="px-4 sm:px-5 py-2 rounded-full text-xs uppercase tracking-wider font-semibold whitespace-nowrap shrink-0 qasr-pressable cursor-pointer ${
          active ? "bg-amber-500 text-stone-950 shadow-md" : inactiveClass
        }">
        ${cat}
      </button>
    `;
  }).join("");
}

function renderMenu() {
  const light = isLight();
  const allItems = Store.getMenu();
  const filtered = allItems.filter((item) => {
    const matchesCat =
      selectedCategory === "All" || item.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  if (filtered.length === 0) {
    els.menuGrid.innerHTML = `
      <div class="col-span-full ${light ? "bg-white border-stone-200 text-stone-500" : "bg-[#181614] border-stone-800 text-stone-400"} border rounded-2xl p-12 text-center">
        No dishes found matching your selection.
      </div>
    `;
    shouldAnimateMenuCards = false;
    return;
  }

  const animateClass = shouldAnimateMenuCards ? "qasr-card-animate" : "";

  els.menuGrid.innerHTML = filtered
    .map((item, idx) => {
      const available = Boolean(item.inStock);
      const off = Number(item.offPercent || 0);
      const finalPrice = getEffectivePrice(item);
      const staggerDelay = shouldAnimateMenuCards ? Math.min(idx * 50, 300) : 0;
      const delayStyle = shouldAnimateMenuCards
        ? `style="animation-delay: ${staggerDelay}ms;"`
        : "";

      const cardClasses = light
        ? `${animateClass} bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm flex flex-col`
        : `${animateClass} bg-[#171513] border border-stone-800/90 rounded-2xl overflow-hidden shadow-xl flex flex-col`;

      const titleClasses = light
        ? "font-serif text-lg sm:text-xl font-bold text-stone-900 leading-snug"
        : "font-serif text-lg sm:text-xl font-bold text-white leading-snug";

      const priceClasses = light
        ? "text-base font-bold text-amber-800"
        : "text-base font-bold text-amber-400";

      const descClasses = light
        ? "text-xs sm:text-sm text-stone-600 mt-1.5 line-clamp-2 leading-relaxed"
        : "text-xs sm:text-sm text-stone-400 mt-1.5 line-clamp-2 leading-relaxed";

      const addBtnClasses = available
        ? light
          ? "flex-1 py-2.5 px-3 rounded-full text-[11px] uppercase tracking-wider font-bold bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-300 qasr-pressable cursor-pointer"
          : "flex-1 py-2.5 px-3 rounded-full text-[11px] uppercase tracking-wider font-bold bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 qasr-pressable cursor-pointer"
        : "flex-1 py-2.5 px-3 rounded-full text-[11px] uppercase tracking-wider font-bold bg-stone-800/40 text-stone-600 cursor-not-allowed";

      const orderNowClasses = available
        ? "flex-1 py-2.5 px-3 rounded-full text-[11px] uppercase tracking-wider font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 qasr-pressable cursor-pointer"
        : "flex-1 py-2.5 px-3 rounded-full text-[11px] uppercase tracking-wider font-bold bg-stone-800/40 text-stone-600 cursor-not-allowed";

      return `
        <article class="${cardClasses}" ${delayStyle}>
          <div class="relative h-48 sm:h-56 bg-stone-900 overflow-hidden">
            <img src="${item.image}" alt="${item.name}"
              class="w-full h-full object-cover ${available ? "" : "grayscale opacity-50"}" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25 pointer-events-none"></div>
            <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold bg-black/75 text-amber-300 border border-amber-500/20">
              ${item.category}
            </span>
            ${
              off > 0 && available
                ? `<span class="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-600 text-white shadow">${off}% OFF</span>`
                : ""
            }
            ${
              !available
                ? `<span class="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-rose-600 text-white">Sold Out</span>`
                : `<span class="absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-medium bg-black/75 text-stone-200">~${item.prepTime}m${item.spiceLevel ? ` • ${item.spiceLevel}` : ""}</span>`
            }
          </div>

          <div class="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
            <div>
              <div class="flex items-start justify-between gap-3">
                <h3 class="${titleClasses}">${item.name}</h3>
                <div class="text-right whitespace-nowrap">
                  <span class="${priceClasses}">${formatPrice(finalPrice)}</span>
                  ${
                    off > 0
                      ? `<span class="block text-xs line-through text-stone-400">${formatPrice(item.price)}</span>`
                      : ""
                  }
                </div>
              </div>
              <p class="${descClasses}">${item.description}</p>
            </div>

            <div class="flex items-center gap-2">
              <button type="button" data-add-to-cart="${item.id}" ${available ? "" : "disabled"} class="${addBtnClasses}">
                ${available ? "+ Add to Cart" : "Unavailable"}
              </button>
              <button type="button" data-order-now="${item.id}" ${available ? "" : "disabled"} class="${orderNowClasses}">
                ${available ? "Order Now" : "Sold Out"}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  shouldAnimateMenuCards = false;
}

function renderDrawer() {
  const fullCartSummary = Store.getCartSummary();
  const isDirectSingle = Boolean(directOrderItem);
  const activeSummary = isDirectSingle
    ? Store.computeSummaryForItems([directOrderItem])
    : fullCartSummary;

  els.cartCountBadge.textContent = fullCartSummary.itemCount;
  els.drawerHeading.textContent = isDirectSingle
    ? "Order This Dish"
    : "Your Cart";

  if (isDirectSingle && fullCartSummary.itemCount > 0) {
    els.showFullCartBtn.classList.remove("hidden");
    els.directShowCartCount.textContent = fullCartSummary.itemCount;
  } else {
    els.showFullCartBtn.classList.add("hidden");
  }

  els.cartEtaText.textContent =
    activeSummary.items.length > 0
      ? `Est. delivery time: ~${activeSummary.estDeliveryMins} mins`
      : "Add items to see delivery estimate";

  els.cartSubtotal.textContent = formatPrice(activeSummary.subtotal);
  els.cartDeliveryFee.textContent = formatPrice(activeSummary.deliveryFee);
  els.cartGrandTotal.textContent = formatPrice(activeSummary.total);
  els.placeOrderBtn.disabled = activeSummary.items.length === 0;

  els.mobileCartCount.textContent = fullCartSummary.itemCount;
  els.mobileCartTotal.textContent = formatPrice(fullCartSummary.total);
  els.mobileOrderBar.classList.toggle(
    "hidden",
    fullCartSummary.itemCount === 0,
  );

  if (activeSummary.items.length === 0) {
    els.cartItemsContainer.innerHTML = `
      <div class="py-8 text-center text-stone-500 text-sm">
        Your cart is empty. Pick a dish from the menu to get started.
      </div>
    `;
    return;
  }

  els.cartItemsContainer.innerHTML = activeSummary.items
    .map(
      (item) => `
      <div class="flex items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div class="flex items-center gap-3 min-w-0">
          <img src="${item.image}" alt="${item.name}" class="w-14 h-14 rounded-xl object-cover bg-stone-100 shrink-0" />
          <div class="min-w-0">
            <h4 class="text-sm font-bold text-stone-900 truncate">${item.name}</h4>
            <p class="text-xs text-stone-500">${formatPrice(item.price)} each</p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-qty-delta="-1" data-item-id="${item.id}"
            class="w-8 h-8 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-sm qasr-pressable cursor-pointer">−</button>
          <span class="w-5 text-center text-sm font-semibold">${item.qty}</span>
          <button type="button" data-qty-delta="1" data-item-id="${item.id}"
            class="w-8 h-8 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-sm qasr-pressable cursor-pointer">+</button>
        </div>
      </div>
    `,
    )
    .join("");
}

function openDrawer({ singleProduct = null } = {}) {
  directOrderItem = singleProduct
    ? Store.buildLineItemFromProduct(singleProduct, 1)
    : null;
  renderDrawer();
  els.cartBackdrop.classList.remove("hidden");
  els.cartDrawer.classList.remove("translate-x-full");
  setTimeout(() => {
    if (checkoutMap) checkoutMap.invalidateSize();
  }, 260);
}

function closeDrawer() {
  els.cartDrawer.classList.add("translate-x-full");
  setTimeout(() => {
    els.cartBackdrop.classList.add("hidden");
    directOrderItem = null;
  }, 250);
}

function openProfile() {
  renderProfileDrawer();
  els.profileBackdrop.classList.remove("hidden");
  els.profileDrawer.classList.remove("-translate-x-full");
}

function closeProfile() {
  els.profileDrawer.classList.add("-translate-x-full");
  setTimeout(() => els.profileBackdrop.classList.add("hidden"), 250);
}

els.themeToggleBtn.addEventListener("click", () => {
  currentTheme = isLight() ? "dark" : "light";
  localStorage.setItem(THEME_KEY, currentTheme);
  applyTheme();
  renderCategories();
  renderMenu();
});

els.mobileSignupLink.addEventListener("click", (e) => {
  if (els.mobileSignupLink.getAttribute("href") === "#profile") {
    e.preventDefault();
    openProfile();
  }
});

els.openCartBtn.addEventListener("click", () =>
  openDrawer({ singleProduct: null }),
);
els.mobileOpenCartBtn.addEventListener("click", () =>
  openDrawer({ singleProduct: null }),
);
els.showFullCartBtn.addEventListener("click", () => {
  directOrderItem = null;
  renderDrawer();
});
els.closeCartBtn.addEventListener("click", closeDrawer);
els.cartBackdrop.addEventListener("click", closeDrawer);

els.userProfileBtn.addEventListener("click", openProfile);
els.closeProfileBtn.addEventListener("click", closeProfile);
els.profileBackdrop.addEventListener("click", closeProfile);

els.userLogoutBtn.addEventListener("click", () => {
  Auth.logoutUser();
  closeProfile();
  renderBrand();
});

els.useMyGpsBtn.addEventListener("click", () => {
  if (!navigator.geolocation)
    return alert("GPS is not supported in this browser.");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      if (checkoutMap && checkoutMarker) {
        checkoutMap.setView([latitude, longitude], 15);
        checkoutMarker.setLatLng([latitude, longitude]);
      }
      detectAddressFromPin(latitude, longitude);
    },
    () =>
      alert(
        "Could not access GPS location. Please drag the pin manually on the Multan map.",
      ),
  );
});

els.categoryFilters.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-category]");
  if (!btn) return;
  selectedCategory = btn.dataset.category;
  shouldAnimateMenuCards = true;
  renderCategories();
  renderMenu();
});

els.menuSearchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  shouldAnimateMenuCards = true;
  renderMenu();
});

els.menuGrid.addEventListener("click", (e) => {
  const addBtn = e.target.closest("[data-add-to-cart]");
  if (addBtn) {
    const product = Store.getMenu().find(
      (m) => m.id === addBtn.dataset.addToCart,
    );
    const added = Store.addToCart(addBtn.dataset.addToCart);
    if (added) {
      directOrderItem = null;
      renderDrawer();
      pulseCartBadge();
      showCartToast(`Added "${product ? product.name : "dish"}" to cart`);
    }
    return;
  }

  const orderNowBtn = e.target.closest("[data-order-now]");
  if (orderNowBtn) {
    const product = Store.getMenu().find(
      (m) => m.id === orderNowBtn.dataset.orderNow,
    );
    if (product && product.inStock) {
      openDrawer({ singleProduct: product });
    }
  }
});

els.cartItemsContainer.addEventListener("click", (e) => {
  const qtyBtn = e.target.closest("[data-qty-delta]");
  if (!qtyBtn) return;
  const delta = Number(qtyBtn.dataset.qtyDelta);
  const itemId = qtyBtn.dataset.itemId;

  if (directOrderItem && directOrderItem.id === itemId) {
    const nextQty = directOrderItem.qty + delta;
    directOrderItem = nextQty > 0 ? { ...directOrderItem, qty: nextQty } : null;
    renderDrawer();
  } else {
    Store.updateCartQty(itemId, delta);
    renderDrawer();
  }
});

els.checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!pinInsideMultan) {
    return alert(
      "Delivery is only available inside Multan, Punjab, Pakistan. Please place the map pin inside Multan.",
    );
  }

  const nameCheck = Validators.validateName(
    document.getElementById("custName").value,
  );
  if (!nameCheck.ok) return alert(nameCheck.msg);

  const phoneCheck = Validators.validatePhone(
    document.getElementById("custPhone").value,
  );
  if (!phoneCheck.ok) return alert(phoneCheck.msg);

  const addrCheck = Validators.validateAddress(
    document.getElementById("custAddress").value,
  );
  if (!addrCheck.ok) return alert(addrCheck.msg);

  const currentUser = Auth.getCurrentUser();
  const isDirectSingle = Boolean(directOrderItem);

  const order = await Store.createOrder({
    customerName: nameCheck.value,
    phone: phoneCheck.value,
    address: addrCheck.value,
    coords: selectedCoords,
    notes: document.getElementById("custNotes").value.trim(),
    userEmail: currentUser ? currentUser.email : "",
    customItems: isDirectSingle ? [directOrderItem] : null,
    clearMainCart: !isDirectSingle,
  });

  if (!order) return;

  directOrderItem = null;
  const waUrl = Store.buildWhatsAppURL(order);
  window.open(waUrl, "_blank", "noopener,noreferrer");

  els.orderSuccessDetails.textContent = `Order #${order.orderId} (${formatPrice(order.total)}) created. Est. delivery: ~${order.estDeliveryMins} mins.`;
  els.whatsappConfirmLink.href = waUrl;
  els.trackCreatedOrderLink.href = `./track-order.html?id=${encodeURIComponent(order.orderId)}`;
  els.orderSuccessBox.classList.remove("hidden");
  els.checkoutForm.reset();

  renderBrand();
  renderDrawer();
});

function refreshAll() {
  applyTheme();
  renderBrand();
  renderCategories();
  renderMenu();
  renderDrawer();
}

window.addEventListener("storage", refreshAll);
window.addEventListener("restro:updated", refreshAll);

initMaps();
initScrollReveals();
refreshAll();
