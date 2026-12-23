'use strict';

const photoGallery = document.querySelector('.work-gallery-content, .work-carousel');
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

const workCarousel = document.querySelector('.work-carousel');
if (workCarousel) {
  const track = workCarousel.querySelector('.work-carousel-track');
  const arrows = workCarousel.querySelector('.work-carousel-arrows');
  const [previous, next] = arrows.querySelectorAll('button');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function updateArrows() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    arrows.hidden = maxScroll <= 1;
    previous.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= maxScroll - 1;
  }

  function scrollToAdjacentJob(direction) {
    const start = track.firstElementChild.offsetLeft;
    const offsets = Array.from(track.children, job => job.offsetLeft - start);
    const position = track.scrollLeft;
    const target = direction > 0
      ? offsets.find(offset => offset > position + 1)
      : offsets.findLast(offset => offset < position - 1);
    if (target !== undefined) {
      track.scrollTo({ left: target, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
  }

  previous.addEventListener('click', () => scrollToAdjacentJob(-1));
  next.addEventListener('click', () => scrollToAdjacentJob(1));
  track.addEventListener('scroll', updateArrows, { passive: true });
  window.addEventListener('resize', updateArrows);
  updateArrows();
}

const revealItems = document.querySelectorAll('.assistant-card');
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
