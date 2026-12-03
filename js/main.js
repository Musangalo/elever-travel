// ============================================
// MAIN APPLICATION
// ============================================
// Each route (index.html, about.html, services.html, destinations.html,
// packages.html, contact.html, blog.html) is now its own real, complete
// HTML document -- not a fragment fetched into a shared shell -- so each
// one is independently crawlable and carries its own title/description/
// canonical URL. This file only handles in-page interactivity now; it no
// longer loads page content or rewrites <head> tags at runtime.

// ============================================
// PAGE NAVIGATION (compatibility layer)
// Existing markup across the site calls these as onclick handlers
// (onclick="showPage('contact')", onclick="goToService('visa')", etc).
// Rather than rewrite every one of those call sites, these functions
// still exist -- they just perform a real navigation to the matching
// static page instead of an in-page fetch.
// ============================================
window.showPage = function (page) {
  window.location.href = page === 'home' ? 'index.html' : page + '.html';
};

// Kept for backward compatibility with any lingering onclick="navTo(...)"
// call sites; closes the mobile menu, then navigates for real.
window.navTo = function (page) {
  closeMobileMenu();
  setTimeout(() => showPage(page), 200);
};

window.goToService = function (serviceId) {
  window.location.href = 'services.html#' + serviceId;
};

window.goToDestination = function (destinationId) {
  window.location.href = 'destinations.html#' + destinationId;
};

window.goToPackage = function (packageId) {
  window.location.href = 'packages.html#' + packageId;
};

window.goToReviewForm = function () {
  window.location.href = 'about.html#leaveReview';
};

window.goToTransferForm = function () {
  window.location.href = 'contact.html#transfer';
};

// Mobile submenu links close the mobile menu, then run the same
// goTo* navigation the desktop dropdown uses.
window.mobileGoTo = function (fn, ...args) {
  closeMobileMenu();
  setTimeout(() => window[fn](...args), 200);
};

// ============================================
// HASH-TARGET HANDLING
// Real links like services.html#visa or destinations.html#bwindi now
// point straight at a specific page. This runs on load (arriving from
// another page) and on hashchange (clicking a dropdown link while
// already on that page, which only changes the hash) to open/scroll to
// the right service card, destination detail, or package panel --
// mirroring what goToService/goToDestination/goToPackage used to do
// inline when they drove the whole page load themselves.
// ============================================
function handleHashTarget() {
  const hash = decodeURIComponent(window.location.hash.replace('#', ''));
  if (!hash) return;

  // Services page: scroll to and highlight the matching service card
  const serviceMap = {
    visa: 0, documentation: 1, hotel: 2, transfers: 3, flights: 4,
    insurance: 5, uganda: 6, international: 7, advisory: 8, events: 9,
    restaurants: 10
  };
  if (Object.prototype.hasOwnProperty.call(serviceMap, hash)) {
    const cards = document.querySelectorAll('.service-card.clickable');
    const card = cards[serviceMap[hash]];
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.style.border = '2px solid var(--gold)';
      card.style.transition = 'border 0.3s, background 0.3s';
      card.style.background = 'var(--dark-3)';
      setTimeout(() => {
        card.style.border = '1px solid rgba(201,168,76,0.12)';
        card.style.background = '';
      }, 3000);
      return;
    }
  }

  // Destinations page: open the matching destination detail view
  if (document.getElementById('destinationDetail') && document.getElementById(`detail-${hash}`)) {
    showDestinationDetail(hash);
    return;
  }

  // Packages page: expand the matching accordion panel
  const pkgPanel = document.getElementById(`pkg-${hash}`);
  if (pkgPanel) {
    const toggle = pkgPanel.querySelector('.pkg-accordion-toggle');
    if (toggle && !pkgPanel.classList.contains('pkg-open')) {
      togglePkgAccordion(toggle);
    } else {
      pkgPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return;
  }

  // Contact page: open the Airport Transfer tab
  if (hash === 'transfer' && document.getElementById('tabTransfer')) {
    document.querySelector('.form-tabs')?.classList.add('visible');
    switchContactTab('transfer');
    document.querySelector('.form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  // Anything else (e.g. #leaveReview on the About page) is a plain
  // element id -- the browser already jumps to it on load for free.
}

document.addEventListener('DOMContentLoaded', handleHashTarget);
window.addEventListener('hashchange', handleHashTarget);

// Mobile menu functions
function closeMobileMenu() {
  const mobileMenu = document.getElementById('mobileMenu');
  const hamburger = document.getElementById('hamburger');
  mobileMenu.classList.remove('open');
  hamburger.classList.remove('open');
  hamburger.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}

// Setup mobile menu
document.addEventListener('DOMContentLoaded', function () {
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');

  hamburger.addEventListener('click', function () {
    const isOpen = mobileMenu.classList.contains('open');
    mobileMenu.classList.toggle('open');
    hamburger.classList.toggle('open');
    hamburger.setAttribute('aria-expanded', !isOpen);
    document.body.style.overflow = isOpen ? '' : 'hidden';
  });

  // Close on escape key
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mobileMenu.classList.contains('open')) {
      closeMobileMenu();
    }
  });

  // Keep hamburger/menu state in sync if the viewport crosses the
  // desktop breakpoint while the menu is open (e.g. device rotation,
  // window resize) -- CSS also force-hides the menu above 900px as a
  // second line of defense, but this keeps the hamburger icon and
  // aria-expanded state consistent too.
  window.addEventListener('resize', function () {
    if (window.innerWidth > 900 && mobileMenu.classList.contains('open')) {
      closeMobileMenu();
    }
  });
});

// Scroll effects
window.addEventListener('scroll', function () {
  const nav = document.getElementById('mainNav');
  const backToTop = document.getElementById('backToTop');
  const scrollY = window.scrollY;

  nav.classList.toggle('scrolled', scrollY > 80);

  if (backToTop) {
    backToTop.classList.toggle('visible', scrollY > 400);
  }
});

// ============================================
// CONTACT PAGE TABS
// Trip enquiries and airport transfer requests are two
// separate forms (different fields, different Formspree
// subject) shown one at a time via tabs, rather than one
// form whose fields change depending on a dropdown value.
// ============================================
window.switchContactTab = function (tab) {
  const isTransfer = tab === 'transfer';
  document.getElementById('tripFormContent').style.display = isTransfer ? 'none' : '';
  document.getElementById('transferFormContent').style.display = isTransfer ? '' : 'none';
  document.getElementById('tabTrip').classList.toggle('active', !isTransfer);
  document.getElementById('tabTransfer').classList.toggle('active', isTransfer);
  document.getElementById('tabTrip').setAttribute('aria-selected', String(!isTransfer));
  document.getElementById('tabTransfer').setAttribute('aria-selected', String(isTransfer));
  // Submitting one form and going back never leaves the other stuck on
  // its success screen.
  document.getElementById('formSuccess').style.display = 'none';
};

// Trip enquiry form submission
window.submitForm = function () {
  // Get form values
  const fname = document.getElementById('fname').value.trim();
  const lname = document.getElementById('lname').value.trim();
  const email = document.getElementById('email').value.trim();
  const travelType = document.getElementById('travelType').value;

  // Honeypot - hidden field only bots fill in. If it has a value, silently
  // pretend to succeed instead of submitting.
  const honeypot = document.getElementById('company');
  if (honeypot && honeypot.value.trim() !== '') {
    document.getElementById('tripFormContent').style.display = 'none';
    document.getElementById('formSuccess').style.display = 'block';
    return;
  }

  // Clear previous errors
  document.querySelectorAll('#tripFormContent .field-error').forEach(e => e.classList.remove('show'));
  document.querySelectorAll('#tripFormContent .form-group input, #tripFormContent .form-group select').forEach(el => el.classList.remove('error'));

  let valid = true;

  if (!fname) {
    document.getElementById('fname').classList.add('error');
    document.getElementById('fname-error').classList.add('show');
    valid = false;
  }
  if (!lname) {
    document.getElementById('lname').classList.add('error');
    document.getElementById('lname-error').classList.add('show');
    valid = false;
  }
  if (!email || !email.includes('@') || !email.includes('.')) {
    document.getElementById('email').classList.add('error');
    document.getElementById('email-error').classList.add('show');
    valid = false;
  }
  if (!travelType) {
    document.getElementById('travelType').classList.add('error');
    document.getElementById('travelType-error').classList.add('show');
    valid = false;
  }

  if (!valid) {
    document.querySelector('#tripFormContent .error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const btn = document.getElementById('submitBtn');
  btn.textContent = 'Sending…';
  btn.disabled = true;

  const formData = {
    name: `${fname} ${lname}`,
    email: email,
    phone: document.getElementById('phone').value || 'Not provided',
    country: document.getElementById('country').value || 'Not provided',
    travel_type: travelType,
    destination: document.getElementById('destination').value || 'Not specified',
    travel_dates: `${document.getElementById('dateFrom').value || 'TBD'} to ${document.getElementById('dateTo').value || 'TBD'}`,
    travellers: document.getElementById('travellers').value || 'Not specified',
    message: document.getElementById('message').value || 'None provided',
    _subject: `New Travel Enquiry — ${fname} ${lname} (${travelType})`
  };

  // Send to Formspree
  fetch('https://formspree.io/f/mdajrpny', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify(formData)
  })
    .then(response => {
      if (response.ok) {
        document.getElementById('formSuccessTitle').textContent = 'Enquiry Received!';
        document.getElementById('formSuccessBody').innerHTML = `Thank you for reaching out to Elever Travel Management. Our travel specialists have received your enquiry and will respond to you at <strong id="confirmEmail">${email}</strong> within 24 hours with a personalised proposal.`;
        document.getElementById('tripFormContent').style.display = 'none';
        document.getElementById('formSuccess').style.display = 'block';
        document.getElementById('formSuccess').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        btn.textContent = "Send Enquiry — We'll Respond Within 24 Hours";
        btn.disabled = false;
        alert('Something went wrong. Please try again or WhatsApp us directly at +256 740 748 155.');
      }
    })
    .catch(() => {
      btn.textContent = "Send Enquiry — We'll Respond Within 24 Hours";
      btn.disabled = false;
      alert('Network error. Please check your connection and try again.');
    });
};

// Airport transfer request form submission -- a fully separate form
// from the trip enquiry above: different fields (pickup/drop-off,
// flight info) and its own Formspree subject line.
window.submitTransferForm = function () {
  const fname = document.getElementById('tfname').value.trim();
  const lname = document.getElementById('tlname').value.trim();
  const email = document.getElementById('temail').value.trim();
  const pickup = document.getElementById('pickupLocation').value.trim();
  const dropoff = document.getElementById('dropoffLocation').value.trim();

  // Honeypot
  const honeypot = document.getElementById('companyTransfer');
  if (honeypot && honeypot.value.trim() !== '') {
    document.getElementById('transferFormContent').style.display = 'none';
    document.getElementById('formSuccess').style.display = 'block';
    return;
  }

  document.querySelectorAll('#transferFormContent .field-error').forEach(e => e.classList.remove('show'));
  document.querySelectorAll('#transferFormContent .form-group input, #transferFormContent .form-group select').forEach(el => el.classList.remove('error'));

  let valid = true;

  if (!fname) {
    document.getElementById('tfname').classList.add('error');
    document.getElementById('tfname-error').classList.add('show');
    valid = false;
  }
  if (!lname) {
    document.getElementById('tlname').classList.add('error');
    document.getElementById('tlname-error').classList.add('show');
    valid = false;
  }
  if (!email || !email.includes('@') || !email.includes('.')) {
    document.getElementById('temail').classList.add('error');
    document.getElementById('temail-error').classList.add('show');
    valid = false;
  }
  if (!pickup) {
    document.getElementById('pickupLocation').classList.add('error');
    document.getElementById('pickupLocation-error').classList.add('show');
    valid = false;
  }
  if (!dropoff) {
    document.getElementById('dropoffLocation').classList.add('error');
    document.getElementById('dropoffLocation-error').classList.add('show');
    valid = false;
  }

  if (!valid) {
    document.querySelector('#transferFormContent .error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const btn = document.getElementById('submitTransferBtn');
  btn.textContent = 'Sending…';
  btn.disabled = true;

  const formData = {
    name: `${fname} ${lname}`,
    email: email,
    phone: document.getElementById('tphone').value || 'Not provided',
    pickup_location: pickup,
    dropoff_location: dropoff,
    flight_number: document.getElementById('flightNumber').value || 'Not provided',
    flight_datetime: document.getElementById('flightDateTime').value || 'Not provided',
    passengers: document.getElementById('passengers').value || 'Not specified',
    luggage: document.getElementById('luggage').value || 'Not specified',
    message: document.getElementById('transferMessage').value || 'None provided',
    _subject: `New Airport Transfer Request — ${fname} ${lname}`
  };

  fetch('https://formspree.io/f/mdajrpny', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify(formData)
  })
    .then(response => {
      if (response.ok) {
        document.getElementById('formSuccessTitle').textContent = 'Transfer Request Received!';
        document.getElementById('formSuccessBody').innerHTML = `Thank you for your airport transfer request. Our team has received your details and will confirm your driver at <strong id="confirmEmail">${email}</strong> within 24 hours.`;
        document.getElementById('transferFormContent').style.display = 'none';
        document.getElementById('formSuccess').style.display = 'block';
        document.getElementById('formSuccess').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        btn.textContent = "Request Transfer — We'll Confirm Within 24 Hours";
        btn.disabled = false;
        alert('Something went wrong. Please try again or WhatsApp us directly at +256 740 748 155.');
      }
    })
    .catch(() => {
      btn.textContent = "Request Transfer — We'll Confirm Within 24 Hours";
      btn.disabled = false;
      alert('Network error. Please check your connection and try again.');
    });
};

// Client review submission (about.html) -- posts to the same Formspree
// endpoint as the two forms above, tagged with its own subject line so
// review emails are easy to tell apart from trip/transfer enquiries.
// There's no visitor account and no live database: someone on our team
// reads each submission and manually adds approved ones to the
// testimonial sections, which is what keeps this simple on a static site.
window.submitReview = function () {
  const name = document.getElementById('revName').value.trim();
  const location = document.getElementById('revLocation').value.trim();
  const text = document.getElementById('revText').value.trim();
  const ratingInput = document.querySelector('input[name="rating"]:checked');
  const rating = ratingInput ? ratingInput.value : '';

  // Honeypot
  const honeypot = document.getElementById('companyReview');
  if (honeypot && honeypot.value.trim() !== '') {
    document.getElementById('reviewFormCard').style.display = 'none';
    document.getElementById('reviewFormSuccess').style.display = 'block';
    return;
  }

  document.querySelectorAll('#reviewFormCard .field-error').forEach(e => e.classList.remove('show'));
  document.querySelectorAll('#reviewFormCard .form-group input, #reviewFormCard .form-group textarea').forEach(el => el.classList.remove('error'));

  let valid = true;

  if (!name) {
    document.getElementById('revName').classList.add('error');
    document.getElementById('revName-error').classList.add('show');
    valid = false;
  }
  if (!location) {
    document.getElementById('revLocation').classList.add('error');
    document.getElementById('revLocation-error').classList.add('show');
    valid = false;
  }
  if (!rating) {
    document.getElementById('revRating-error').classList.add('show');
    valid = false;
  }
  if (!text) {
    document.getElementById('revText').classList.add('error');
    document.getElementById('revText-error').classList.add('show');
    valid = false;
  }

  if (!valid) {
    document.querySelector('#reviewFormCard .error, #reviewFormCard .field-error.show')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const btn = document.getElementById('submitReviewBtn');
  btn.textContent = 'Sending…';
  btn.disabled = true;

  const formData = {
    name: name,
    location: location,
    rating: `${rating} out of 5 stars`,
    review: text,
    _subject: `New Review Submission — ${name} (${rating}★)`
  };

  fetch('https://formspree.io/f/mdajrpny', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify(formData)
  })
    .then(response => {
      if (response.ok) {
        document.getElementById('reviewFormCard').style.display = 'none';
        document.getElementById('reviewFormSuccess').style.display = 'block';
        document.getElementById('reviewFormSuccess').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        btn.textContent = 'Submit Your Review';
        btn.disabled = false;
        alert('Something went wrong. Please try again or WhatsApp us directly at +256 740 748 155.');
      }
    })
    .catch(() => {
      btn.textContent = 'Submit Your Review';
      btn.disabled = false;
      alert('Network error. Please check your connection and try again.');
    });
};

// ============================================
// SERVICE DETAIL FUNCTIONS
// ============================================

// Show service detail view
window.showServiceDetail = function (serviceId) {
  const servicesGrid = document.querySelector('.services-grid');
  const serviceDetail = document.getElementById('serviceDetail');
  const detailContent = document.getElementById('serviceDetailContent');

  // Hide services grid
  if (servicesGrid) servicesGrid.style.display = 'none';

  // Get the detail template
  const template = document.getElementById(`detail-${serviceId}`);
  if (template) {
    detailContent.innerHTML = template.innerHTML;
    serviceDetail.style.display = 'block';

    // Scroll to detail view
    serviceDetail.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

// Close service detail view
window.closeServiceDetail = function () {
  const servicesGrid = document.querySelector('.services-grid');
  const serviceDetail = document.getElementById('serviceDetail');

  // Show services grid
  if (servicesGrid) servicesGrid.style.display = 'grid';

  // Hide detail view
  serviceDetail.style.display = 'none';

  // Scroll back to top of services
  document.querySelector('.section-eyebrow')?.scrollIntoView({ behavior: 'smooth' });
};

// ============================================
// DESTINATION DETAIL FUNCTIONS
// ============================================

// Show destination detail view
window.showDestinationDetail = function (destinationId) {
  const destDetail = document.getElementById('destinationDetail');
  const detailContent = document.getElementById('destinationDetailContent');

  // Hide all destination grids
  document.querySelectorAll('.dest-grid').forEach(grid => {
    grid.style.display = 'none';
  });

  // Get the detail template
  const template = document.getElementById(`detail-${destinationId}`);
  if (template) {
    detailContent.innerHTML = template.innerHTML;
    destDetail.style.display = 'block';

    // Scroll to detail view
    destDetail.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

// Close destination detail view
window.closeDestinationDetail = function () {
  const destDetail = document.getElementById('destinationDetail');

  // Show all destination grids
  document.querySelectorAll('.dest-grid').forEach(grid => {
    grid.style.display = 'grid';
  });

  // Hide detail view
  destDetail.style.display = 'none';

  // Scroll back to top of destinations
  document.querySelector('.dest-hero')?.scrollIntoView({ behavior: 'smooth' });
};

// Expand/collapse a submenu inside the mobile nav (Services, Destinations,
// Packages) -- tapping the chevron toggles it; tapping the label itself
// still navigates straight to the page, same as desktop.
window.toggleMobileSubmenu = function (btn) {
  const item = btn.closest('.mobile-menu-item');
  const submenu = item?.querySelector('.mobile-submenu');
  if (!submenu) return;
  const isOpen = submenu.classList.contains('open');

  // Close any other open submenu so only one is expanded at a time
  document.querySelectorAll('.mobile-submenu.open').forEach(el => {
    if (el !== submenu) {
      el.classList.remove('open');
      el.previousElementSibling?.querySelector('.mobile-submenu-toggle')?.classList.remove('open');
    }
  });

  submenu.classList.toggle('open', !isOpen);
  btn.classList.toggle('open', !isOpen);
  btn.setAttribute('aria-expanded', String(!isOpen));
};

// ============================================
// THEME TOGGLE (light default, dark optional)
// ============================================
(function () {
  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
    }
    const label = document.getElementById('themeLabel');
    if (label) label.textContent = theme === 'light' ? 'Light' : 'Dark';
  }

  // Apply saved preference (or default to light) as early as possible --
  // must match the inline <head> script in every page, or the two can
  // disagree and flash/fight each other.
  const saved = localStorage.getItem('elever-theme') || 'light';
  applyTheme(saved);

  document.addEventListener('DOMContentLoaded', function () {
    const toggle = document.getElementById('themeToggle');
    if (!toggle) return;
    toggle.addEventListener('click', function () {
      const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      const next = current === 'light' ? 'dark' : 'light';
      localStorage.setItem('elever-theme', next);
      applyTheme(next);
    });
  });
})();

// ============================================
// PHOTO GALLERY LIGHTBOX
// ============================================
(function () {
  let items = [];
  let currentIndex = 0;

  function refreshItems() {
    items = Array.from(document.querySelectorAll('.photo-gallery-item'));
  }

  function show(index) {
    if (!items.length) return;
    currentIndex = (index + items.length) % items.length;
    const el = items[currentIndex];
    const img = document.getElementById('lightboxImg');
    const caption = document.getElementById('lightboxCaption');
    if (!img || !caption) return;
    img.src = el.getAttribute('data-full');
    img.alt = el.getAttribute('data-caption') || '';
    caption.textContent = el.getAttribute('data-caption') || '';
  }

  window.openLightbox = function (el) {
    refreshItems();
    const index = items.indexOf(el);
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;
    show(index === -1 ? 0 : index);
    lightbox.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  };

  window.closeLightbox = function () {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;
    lightbox.style.display = 'none';
    document.body.style.overflow = '';
  };

  window.closeLightboxOnBackdrop = function (event) {
    if (event.target && event.target.id === 'lightbox') {
      window.closeLightbox();
    }
  };

  window.lightboxNav = function (direction) {
    show(currentIndex + direction);
  };

  document.addEventListener('keydown', function (e) {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox || lightbox.style.display !== 'flex') return;
    if (e.key === 'Escape') window.closeLightbox();
    if (e.key === 'ArrowLeft') window.lightboxNav(-1);
    if (e.key === 'ArrowRight') window.lightboxNav(1);
  });
})();

// ============================================
// PACKAGES PAGE ACCORDION
// ============================================
// Only one package is expanded at a time -- clicking a header opens that
// package (scrolling its header into view since the page height changes)
// and closes whichever one was open before, instead of everyone having to
// scroll past every package to reach the ones further down the page.
window.togglePkgAccordion = function (btn) {
  const panel = btn.closest('.pkg-full');
  if (!panel) return;
  const wasOpen = panel.classList.contains('pkg-open');

  document.querySelectorAll('.pkg-full.pkg-accordion.pkg-open').forEach(function (el) {
    el.classList.remove('pkg-open');
    const toggle = el.querySelector('.pkg-accordion-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  });

  if (!wasOpen) {
    panel.classList.add('pkg-open');
    btn.setAttribute('aria-expanded', 'true');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

// ============================================
// SHOP: CART & CHECKOUT
// ============================================
// The cart is kept in sessionStorage (not a JS variable) so it survives
// a reload or a trip to another page within the same visit --
// each cart line stores its own price/name/image snapshot at add-time
// so the cart never has to re-read the shop page's DOM to render itself.


function getCart() {
  try { return JSON.parse(sessionStorage.getItem('elever_cart') || '[]'); }
  catch (e) { return []; }
}
function saveCart(cart) {
  sessionStorage.setItem('elever_cart', JSON.stringify(cart));
}

// +/- buttons on each product card, before it's in the cart
window.stepQty = function (btn, delta) {
  const input = btn.parentElement.querySelector('.qty-input');
  const next = Math.max(1, (parseInt(input.value, 10) || 1) + delta);
  input.value = next;
};

window.addToCart = function (btn) {
  const card = btn.closest('[data-id]'); // a shop grid card or a product page
  const id = card.dataset.id;
  const name = card.dataset.name;
  const image = card.dataset.image;
  // One or more choices (e.g. Size and Colour), joined into one line label;
  // an option can carry its own price (e.g. suitcase cover sizes)
  const selects = Array.from(card.querySelectorAll('.shop-variant'));
  const variant = selects.length ? selects.map(s => s.value).join(' / ') : null;
  const pricedOption = selects.map(s => s.selectedOptions[0]).find(o => o && o.dataset.price);
  const price = parseInt(pricedOption ? pricedOption.dataset.price : card.dataset.price, 10);
  const qtyInput = card.querySelector('.qty-input');
  const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);

  const cart = getCart();
  const lineKey = id + '|' + (variant || '');
  const existing = cart.find(i => (i.id + '|' + (i.variant || '')) === lineKey);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({ id, name, price, image, variant, qty });
  }
  saveCart(cart);
  renderCart();

  qtyInput.value = 1;
  const originalLabel = btn.textContent;
  btn.textContent = 'Added ✓︎'; // ︎ keeps the tick as plain text, not a coloured emoji
  btn.disabled = true;
  setTimeout(() => { btn.textContent = originalLabel; btn.disabled = false; }, 1200);
};

window.updateCartQty = function (index, delta) {
  const cart = getCart();
  if (!cart[index]) return;
  cart[index].qty = Math.max(1, cart[index].qty + delta);
  saveCart(cart);
  renderCart();
};

window.removeCartItem = function (index) {
  const cart = getCart();
  cart.splice(index, 1);
  saveCart(cart);
  renderCart();
};

window.renderCart = function () {
  const count = getCart().reduce((n, i) => n + i.qty, 0);
  document.querySelectorAll('.cart-count').forEach(el => { el.textContent = count; });
  const list = document.getElementById('cartItemsList');
  if (!list) return; // Not currently on the Shop page
  const emptyMsg = document.getElementById('cartEmptyMsg');
  const summary = document.getElementById('cartSummary');
  const cart = getCart();

  if (cart.length === 0) {
    list.innerHTML = '';
    if (emptyMsg) emptyMsg.style.display = '';
    if (summary) summary.style.display = 'none';
    return;
  }

  if (emptyMsg) emptyMsg.style.display = 'none';
  if (summary) summary.style.display = '';

  let total = 0;
  list.innerHTML = cart.map(function (item, i) {
    total += item.price * item.qty;
    return (
      '<div class="cart-item">' +
        '<img src="' + item.image + '" alt="' + item.name + '" class="cart-item-img">' +
        '<div class="cart-item-info">' +
          '<div class="cart-item-name">' + item.name + (item.variant ? ' — ' + item.variant : '') + '</div>' +
          '<div class="cart-item-price">UGX ' + item.price.toLocaleString() + ' each</div>' +
        '</div>' +
        '<div class="qty-stepper">' +
          '<button type="button" onclick="updateCartQty(' + i + ',-1)" aria-label="Decrease quantity">−</button>' +
          '<span>' + item.qty + '</span>' +
          '<button type="button" onclick="updateCartQty(' + i + ',1)" aria-label="Increase quantity">+</button>' +
        '</div>' +
        '<button type="button" class="cart-item-remove" onclick="removeCartItem(' + i + ')" aria-label="Remove item">✕</button>' +
      '</div>'
    );
  }).join('');

  const totalEl = document.getElementById('cartTotal');
  if (totalEl) totalEl.textContent = 'UGX ' + total.toLocaleString();
};

// --- Checkout ---------------------------------------------------------
// Two ways to order:
//   * Online payment (Pesapal): MTN, Airtel or card. Offered only when the server says
//     it is switched on (GET /api/config), so until then the shop uses WhatsApp.
//   * WhatsApp: sends the order to Elever with everything pre-filled.
// Orders go to this WhatsApp number:
const SHOP_WHATSAPP = '256740748155';

function cartTotal(cart) {
  return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

// Reads and checks the name/email/phone fields. Returns null (after telling the
// customer) if something is missing.
function readCheckoutForm() {
  const cart = getCart();
  if (cart.length === 0) { alert('Your cart is empty.'); return null; }
  const name = document.getElementById('cartName').value.trim();
  const email = document.getElementById('cartEmail').value.trim();
  const phone = document.getElementById('cartPhone').value.trim();
  if (!name || !email || !phone) {
    alert('Please fill in your name, email, and phone number before checkout.');
    return null;
  }
  return { cart, name, email, phone };
}

window.checkoutCart = function () {
  const form = readCheckoutForm();
  if (!form) return;
  const { cart, name, email, phone } = form;
  const lines = cart.map(i => '- ' + i.name + (i.variant ? ' (' + i.variant + ')' : '') + ' x' + i.qty +
    ' = UGX ' + (i.price * i.qty).toLocaleString());
  const message = 'Hello Elever Travel, I would like to order:\n' + lines.join('\n') +
    '\n\nTotal: UGX ' + cartTotal(cart).toLocaleString() +
    '\n\nName: ' + name + '\nEmail: ' + email + '\nPhone: ' + phone;
  window.open('https://wa.me/' + SHOP_WHATSAPP + '?text=' + encodeURIComponent(message), '_blank', 'noopener');
};

window.payOnline = async function () {
  const form = readCheckoutForm();
  if (!form) return;
  const btn = document.getElementById('payBtn');
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Opening secure payment…';
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Only what was ordered and who is paying -- the server works out the price itself
      body: JSON.stringify({
        items: form.cart.map(i => ({ id: i.id, variant: i.variant, qty: i.qty })),
        customer: { name: form.name, email: form.email, phone: form.phone }
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.redirectUrl) throw new Error(data.error || 'Payment could not be started.');
    window.location.href = data.redirectUrl; // Pesapal's secure payment page
  } catch (e) {
    alert((e && e.message) || 'We could not start the payment.');
    btn.disabled = false;
    btn.textContent = label;
  }
};

// Show the payment buttons that fit what is switched on
function applyPaymentMode(online) {
  const pay = document.getElementById('payBtn');
  const wa = document.getElementById('checkoutBtn');
  const note = document.getElementById('checkoutNote');
  if (!pay || !wa || !note) return; // not on the Shop page
  pay.style.display = online ? '' : 'none';
  wa.classList.toggle('submit-btn-secondary', online);
  wa.textContent = online ? 'Or Order on WhatsApp Instead' : 'Send Order on WhatsApp';
  note.textContent = online
    ? 'Pay securely by MTN Mobile Money, Airtel Money or card. You will be taken to a secure payment page and brought back here.'
    : 'Your order opens in WhatsApp, ready to send. We\'ll confirm availability and share Mobile Money payment details.';
}

// Draw any cart saved earlier in this visit (Shop page cart, and the cart count on product pages)
document.addEventListener('DOMContentLoaded', function () { renderCart(); });

document.addEventListener('DOMContentLoaded', function () {
  if (!document.getElementById('payBtn')) return;
  fetch('/api/config', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : { onlinePayments: false }))
    .then(cfg => applyPaymentMode(Boolean(cfg && cfg.onlinePayments)))
    .catch(() => applyPaymentMode(false));
});

// Options with their own price: show the chosen option's price on the card/page
window.updateVariantPrice = function (select) {
  const opt = select.selectedOptions[0];
  const card = select.closest('[data-id]');
  const priceEl = card && card.querySelector('.shop-price');
  if (opt && opt.dataset.price && priceEl) {
    priceEl.textContent = 'UGX ' + parseInt(opt.dataset.price, 10).toLocaleString();
  }
};

// Product pages: clicking a thumbnail swaps it into the main photo
window.showProductPhoto = function (thumb) {
  const main = document.getElementById('productMainImage');
  if (main) main.style.backgroundImage = "url('" + thumb.dataset.src + "')";
  thumb.parentElement.querySelectorAll('.product-thumb').forEach(t => t.classList.toggle('active', t === thumb));
};

// ============================================
// CONTACT FORM: PREFILL THE DESTINATION
// Destination tiles link to contact.html?destination=Zanzibar%2C%20Tanzania so the
// enquiry form opens with that place already filled in.
// ============================================
(function () {
  var input = document.getElementById('destination');
  var dest = new URLSearchParams(window.location.search).get('destination');
  if (!input || !dest || input.value) return;
  input.value = dest.slice(0, 120);
  document.addEventListener('DOMContentLoaded', function () {
    (document.querySelector('.form-card') || input).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
})();
