'use strict';

// Confirmed business contact details.
const business = { name: 'Epsom Local Locksmith', phone: '0203 7720564' };

document.querySelectorAll('[data-brand]').forEach(element => { element.textContent = business.name; });
const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());
if (window.lucide) window.lucide.createIcons();

const menuButton = document.querySelector('.menu-toggle');
const mobileNav = document.getElementById('mobile-nav');
function closeMenu() {
  document.querySelectorAll('.nav-group[open]').forEach(group => { group.open = false; });
  mobileNav.hidden = true;
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
}
menuButton.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') !== 'true';
  mobileNav.hidden = !expanded;
  menuButton.setAttribute('aria-expanded', String(expanded));
  menuButton.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
});
mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
window.matchMedia('(min-width: 801px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

const phoneLink = document.querySelector('.contact-phone');
if (phoneLink && business.phone) {
  const digits = business.phone.replace(/[^+\d]/g, '');
  const dialNumber = digits;
  phoneLink.href = 'tel:' + dialNumber;
  phoneLink.removeAttribute('aria-disabled');
  phoneLink.querySelector('span').textContent = business.phone;
  phoneLink.setAttribute('aria-label', `Call ${business.name} on ${business.phone}`);
  document.querySelectorAll('[data-call-link]').forEach(link => { link.href = 'tel:' + dialNumber; });
  document.querySelector('.contact-status').textContent = 'Call for a quote and current arrival estimate.';
} else if (phoneLink) {
  phoneLink.addEventListener('click', event => event.preventDefault());
}

const hero = document.querySelector('.hero');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobileCallBar = document.querySelector('.mobile-call-bar');
const heroCall = mobileCallBar && hero.querySelector('.hero-actions [data-call-link]');
const enquirySection = mobileCallBar && document.getElementById('enquiry');
const siteHeader = mobileCallBar && document.querySelector('.header-inner');
const mobileCallViewport = mobileCallBar && window.matchMedia('(max-width: 560px)');
let framePending = false;

function updateLockMotion() {
  if (!hero) return;
  const bounds = hero.getBoundingClientRect();
  const progress = Math.min(1, Math.max(0, -bounds.top / bounds.height));
  const amount = reducedMotion.matches ? 0.15 : 1;
  hero.style.setProperty('--lock-y', `${progress * 24 * amount}px`);
  hero.style.setProperty('--lock-angle', `${-7 + progress * 18 * amount}deg`);
}

function updateViewport() {
  framePending = false;
  if (mobileCallBar) {
    // Show the call link between the hero and enquiry section.
    mobileCallBar.hidden = !mobileCallViewport.matches ||
      heroCall.getBoundingClientRect().bottom > siteHeader.getBoundingClientRect().bottom ||
      enquirySection.getBoundingClientRect().top <= window.innerHeight;
  }
  updateLockMotion();
}

function queueViewportUpdate() {
  if (!framePending) {
    framePending = true;
    requestAnimationFrame(updateViewport);
  }
}

window.addEventListener('scroll', queueViewportUpdate, { passive: true });
if (mobileCallBar) {
  window.addEventListener('resize', queueViewportUpdate);
  window.addEventListener('pageshow', queueViewportUpdate);
}
reducedMotion.addEventListener('change', updateLockMotion);
updateViewport();

// Close disclosure menus after navigation, outside clicks or Escape.
document.querySelectorAll('.nav-group').forEach(group => {
  group.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { group.open = false; }));
});
document.addEventListener('click', event => {
  document.querySelectorAll('.nav-group[open]').forEach(group => {
    if (!group.contains(event.target)) group.open = false;
  });
});
