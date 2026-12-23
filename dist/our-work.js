'use strict';

const photoGallery = document.querySelector('.work-gallery-content, .work-grid--recent');
const workDialog = document.querySelector('.work-dialog');

if (photoGallery && typeof workDialog?.showModal === 'function') {
  const enlargedPhoto = workDialog.querySelector('img');
  const closePhoto = workDialog.querySelector('button');
  let openedPhoto;

  photoGallery.addEventListener('click', event => {
    const photo = event.target.closest('.work-photo');
    if (!photo || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    openedPhoto = photo;
    enlargedPhoto.alt = photo.querySelector('img').alt;
    enlargedPhoto.src = photo.href;
    workDialog.showModal();
  });

  closePhoto.addEventListener('click', () => workDialog.close());
  workDialog.addEventListener('click', event => {
    if (event.target === workDialog) workDialog.close();
  });
  workDialog.addEventListener('close', () => {
    enlargedPhoto.removeAttribute('src');
    openedPhoto.focus({ preventScroll: true });
  });
}

const revealItems = document.querySelectorAll('.work-grid[data-reveal] .work-photo, .assistant-card');
if (
  revealItems.length &&
  'IntersectionObserver' in window &&
  window.matchMedia('(prefers-reduced-motion: no-preference)').matches
) {
  const observer = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('is-awaiting-reveal');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 });

  for (const item of revealItems) {
    item.classList.add('is-awaiting-reveal');
    observer.observe(item);
  }
}
