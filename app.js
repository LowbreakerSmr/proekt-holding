const requestDialog = document.querySelector('#request-dialog');
const thanksDialog = document.querySelector('#thanks-dialog');
const photoDialog = document.querySelector('#photo-dialog');
const modalBody = document.querySelector('#modal-body');

const projectFilters = document.querySelector('.project-filters');
const projectFilterButtons = [...projectFilters.querySelectorAll('[data-filter]')];
const projects = [...document.querySelectorAll('#projects .project')];
const projectCount = document.querySelector('.project-count');

function filterProjects(category) {
  let visible = 0;
  for (const project of projects) {
    project.hidden = category !== 'all' && project.dataset.category !== category;
    if (!project.hidden) visible++;
  }
  for (const button of projectFilterButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === category));
  }
  projectCount.textContent = 'Показано ' + visible + ' из ' + projects.length;
}

projectFilters.hidden = false;
projectFilters.addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (button) filterProjects(button.dataset.filter);
});
filterProjects('all');

function revealLinkedProject() {
  if (!/^#project-\d+$/.test(location.hash)) return;
  const project = document.getElementById(location.hash.slice(1));
  if (!project) return;

  if (project.hidden) filterProjects('all');
  const details = project.querySelector('.project-details');
  details.open = true;
  details.querySelector('summary').focus({ preventScroll: true });
  project.scrollIntoView();
}
window.addEventListener('hashchange', revealLinkedProject);
for (const link of document.querySelectorAll('.featured-project')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.hash !== location.hash) return;
    event.preventDefault();
    revealLinkedProject();
  });
}
revealLinkedProject();


document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-request]');
  if (trigger) {
    const template = document.getElementById('form-' + trigger.dataset.request);
    modalBody.replaceChildren(template.content.cloneNode(true));
    const form = modalBody.querySelector('form');
    form.dataset.subject = trigger.dataset.subject || '';
    if (trigger.dataset.subject) {
      const subject = document.createElement('p');
      subject.className = 'modal-subject';
      subject.textContent = trigger.dataset.subject;
      form.querySelector('h3').after(subject);
    }
    requestDialog.showModal();
    form.elements.username.focus();
  }

  const photo = event.target.closest('[data-photo]');
  if (photo && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    const group = photo.closest('.documents, .project');
    gallery = [...group.querySelectorAll('[data-photo]')];
    showPhoto(gallery.indexOf(photo));
    photoDialog.showModal();
  }

  const close = event.target.closest('[data-close]');
  if (close) close.closest('dialog').close();
});

document.addEventListener('submit', async event => {
  const form = event.target.closest('.request');
  if (!form) return;

  event.preventDefault();
  const phone = form.elements.phone;
  const value = phone.value.trim();
  if (value.startsWith('+7') && value.replace(/\D/g, '').length !== 11) {
    phone.setCustomValidity('Введите полный номер телефона.');
    phone.reportValidity();
    return;
  }
  const button = form.querySelector('button');
  const status = form.querySelector('.status');
  const openedInDialog = requestDialog.contains(form);
  status.removeAttribute('data-error');
  if (location.protocol === 'file:') {
    status.dataset.error = '';
    status.textContent = 'Вы открыли файл для просмотра. Для отправки заявки нужен сервер с PHP.';
    return;
  }

  button.disabled = true;
  status.textContent = 'Отправляем заявку…';
  try {
    const data = new FormData(form);
    data.set('formtype', form.dataset.type);
    data.set('subject', form.dataset.subject || '');
    for (const field of campaignFields) {
      const value = campaign.get(field);
      if (value) data.set(field, value.slice(0, 250));
    }
    const response = await fetch(form.action, { method: 'POST', body: data });
    const result = await response.json();
    if (!response.ok || result.ok !== true) {
      throw new Error(result.message || 'Не удалось отправить заявку.');
    }
    form.reset();
    status.textContent = '';
    if (openedInDialog && requestDialog.contains(form)) requestDialog.close();
    if (!thanksDialog.open) thanksDialog.showModal();
  } catch (error) {
    status.dataset.error = '';
    status.textContent = error instanceof SyntaxError
      ? 'Сервер формы недоступен. Попробуйте позже или свяжитесь с нами по телефону.'
      : error.message;
  } finally {
    button.disabled = false;
  }
});


const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const heroVideo = document.querySelector('.hero-video');
const heroVideoControl = document.querySelector('.hero-video-control');

function updateHeroVideoControl() {
  heroVideoControl.textContent = heroVideo.paused ? 'Воспроизвести видео' : 'Пауза видео';
}

async function playHeroVideo() {
  if (!heroVideo.getAttribute('src')) heroVideo.src = heroVideo.dataset.src;
  try {
    await heroVideo.play();
  } catch {
    updateHeroVideoControl();
  }
}

heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-playing'));
heroVideo.addEventListener('play', updateHeroVideoControl);
heroVideo.addEventListener('pause', updateHeroVideoControl);
heroVideo.addEventListener('error', () => {
  heroVideo.classList.remove('is-playing');
  heroVideoControl.hidden = true;
});
heroVideoControl.addEventListener('click', () => {
  if (heroVideo.paused) playHeroVideo();
  else heroVideo.pause();
});
reduceMotion.addEventListener('change', event => {
  if (event.matches) {
    heroVideo.pause();
    heroVideo.classList.remove('is-playing');
  }
});

heroVideoControl.hidden = false;
function startHeroVideo() {
  const desktop = matchMedia('(min-width: 741px)').matches;
  const connection = navigator.connection;
  const slowConnection = connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType || '');
  if (desktop && !slowConnection && !reduceMotion.matches && !heroVideo.getAttribute('src')) playHeroVideo();
}
if (document.readyState === 'complete') startHeroVideo();
else window.addEventListener('load', startHeroVideo, { once: true });


const header = document.querySelector('.site-header');
const menu = [...header.querySelectorAll('nav a')];
const menuSections = menu.map(link => document.querySelector(link.hash));

function updateMenu() {
  const edge = header.getBoundingClientRect().bottom + 12;
  let current = -1;
  for (const [index, section] of menuSections.entries()) {
    if (section.getBoundingClientRect().top <= edge) current = index;
  }
  for (const [index, link] of menu.entries()) {
    if (index === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

let menuFrame = 0;
function scheduleMenuUpdate() {
  if (menuFrame) return;
  menuFrame = requestAnimationFrame(() => {
    menuFrame = 0;
    updateMenu();
  });
}
window.addEventListener('scroll', scheduleMenuUpdate, { passive: true });
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--header-height', header.offsetHeight + 'px');
  scheduleMenuUpdate();
}).observe(header);
updateMenu();

const facts = document.querySelector('.stats');
const factObserver = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  factObserver.disconnect();
  if (reduceMotion.matches) return;

  const values = [...facts.querySelectorAll('.fact-ring')].map(ring => {
    const node = ring.querySelector('span');
    const value = Number(node.textContent);
    const percent = parseFloat(ring.style.getPropertyValue('--fact-progress'));
    ring.setAttribute('aria-label', String(value));
    return { ring, node, value, percent };
  });
  const start = performance.now();
  function step(now) {
    const progress = Math.min(1, (now - start) / 750);
    const eased = 1 - (1 - progress) ** 3;
    for (const { ring, node, value, percent } of values) {
      ring.style.setProperty('--fact-progress', (percent * eased) + '%');
      node.textContent = Math.round(value * eased);
    }
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}, { threshold: 0.2 });
factObserver.observe(facts);

const featureObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    featureObserver.unobserve(entry.target);
    if (!reduceMotion.matches) {
      entry.target.animate([
        { opacity: 0.65, transform: 'translateY(12px) scale(.98)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ], { duration: 420, easing: 'ease-out' });
    }
  }
}, { threshold: 0.15 });
const featureButtons = [...document.querySelectorAll('.features .feature')];
const featureTexts = featureButtons.map(button => document.getElementById(button.getAttribute('aria-controls')));
for (const [index, feature] of featureButtons.entries()) {
  featureObserver.observe(feature);
  feature.addEventListener('click', () => {
    for (const [item, button] of featureButtons.entries()) {
      const selected = item === index;
      button.setAttribute('aria-pressed', String(selected));
      featureTexts[item].hidden = !selected;
    }
  });
}

function mountCarousel(track, label, showDots) {
  const slides = [...track.children];
  const controls = document.createElement('div');
  controls.className = 'carousel-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', label);

  function control(text, description) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-label', description);
    controls.append(button);
    return button;
  }

  const previous = control('‹', 'Предыдущая карточка');
  const dots = showDots ? slides.map((slide, index) =>
    control('•', 'Перейти к карточке ' + (index + 1))) : [];
  for (const dot of dots) dot.classList.add('carousel-dot');
  const next = control('›', 'Следующая карточка');
  track.after(controls);

  function positions() {
    const limit = Math.max(0, track.scrollWidth - track.clientWidth);
    const origin = slides[0].offsetLeft;
    return [...new Set(slides.map(slide => Math.min(limit, slide.offsetLeft - origin)))];
  }

  function goTo(left) {
    track.scrollTo({ left, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
  }

  function refresh() {
    const stops = positions();
    const offset = track.scrollLeft;
    previous.disabled = offset <= 2;
    next.disabled = offset >= stops.at(-1) - 2;
    controls.hidden = stops.length === 1;
    const nearest = stops.reduce((best, point, index) =>
      Math.abs(point - offset) < Math.abs(stops[best] - offset) ? index : best, 0);
    for (const [index, dot] of dots.entries()) {
      dot.hidden = index >= stops.length;
      if (index === nearest) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    }
  }

  previous.addEventListener('click', () => {
    const left = positions().findLast(point => point < track.scrollLeft - 2);
    if (left !== undefined) goTo(left);
  });
  next.addEventListener('click', () => {
    const left = positions().find(point => point > track.scrollLeft + 2);
    if (left !== undefined) goTo(left);
  });
  for (const [index, dot] of dots.entries()) {
    dot.addEventListener('click', () => goTo(positions()[index]));
  }
  track.addEventListener('scroll', refresh, { passive: true });
  new ResizeObserver(refresh).observe(track);
  refresh();
}

mountCarousel(document.querySelector('.cards'), 'Листать услуги', true);
mountCarousel(document.querySelector('.documents'), 'Листать отзывы и сертификаты', false);

const photoImage = photoDialog.querySelector('img');
const photoStage = photoDialog.querySelector('.photo-stage');
const photoControls = photoDialog.querySelector('.photo-controls');
const photoCount = photoDialog.querySelector('[data-photo-count]');
const zoomButton = photoDialog.querySelector('[data-photo-zoom]');
let gallery = [];
let photoIndex = 0;
let touchStart = null;

function showPhoto(index) {
  photoIndex = (index + gallery.length) % gallery.length;
  const link = gallery[photoIndex];
  photoImage.alt = link.querySelector('img').alt;
  photoImage.src = link.href;
  photoStage.classList.remove('zoomed');
  photoStage.scrollTo(0, 0);
  zoomButton.setAttribute('aria-pressed', 'false');
  photoControls.hidden = gallery.length < 2;
  photoCount.textContent = (photoIndex + 1) + ' / ' + gallery.length;
}

photoDialog.addEventListener('click', event => {
  const direction = event.target.closest('[data-photo-step]');
  if (direction) showPhoto(photoIndex + Number(direction.dataset.photoStep));
  if (event.target === zoomButton || event.target === photoImage) {
    const zoomed = photoStage.classList.toggle('zoomed');
    zoomButton.setAttribute('aria-pressed', String(zoomed));
    if (!zoomed) photoStage.scrollTo(0, 0);
  }
});

photoDialog.addEventListener('keydown', event => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step || gallery.length < 2 || photoStage.classList.contains('zoomed')) return;
  event.preventDefault();
  showPhoto(photoIndex + step);
});

photoStage.addEventListener('touchstart', event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
photoStage.addEventListener('touchend', event => {
  const start = touchStart;
  touchStart = null;
  if (!start || gallery.length < 2 || photoStage.classList.contains('zoomed')) return;
  const end = event.changedTouches[0];
  const x = end.clientX - start.clientX;
  const y = end.clientY - start.clientY;
  if (Math.abs(x) > 55 && Math.abs(x) > Math.abs(y)) showPhoto(photoIndex + (x < 0 ? 1 : -1));
}, { passive: true });
photoStage.addEventListener('touchcancel', () => { touchStart = null; });

function formatRussianPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (value.startsWith('+7') || (/^[78]/.test(digits) && digits.length !== 10)) {
    digits = digits.slice(1);
  }
  const parts = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 8), digits.slice(8, 10)];
  let result = '+7';
  if (parts[0]) result += ' (' + parts[0] + (parts[0].length === 3 ? ')' : '');
  for (const part of parts.slice(1)) {
    if (part) result += ' ' + part;
  }
  return result;
}

document.addEventListener('input', event => {
  const phone = event.target.closest('.request input[type="tel"]');
  if (!phone) return;
  phone.setCustomValidity('');
  const value = phone.value;
  const digits = value.replace(/\D/g, '');
  if (event.inputType?.startsWith('delete') || phone.selectionEnd !== value.length ||
      (value.startsWith('+') && !value.startsWith('+7')) || digits.length > 11) return;
  if (digits) phone.value = formatRussianPhone(value);
});

const campaign = new URLSearchParams(location.search);
const campaignFields = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term'];
