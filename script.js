const body = document.body;
const themeToggle = document.querySelector('.theme-toggle');
const mobileMenu = document.querySelector('.mobile-menu');
const navLinks = document.querySelector('.nav-links');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function applyTheme(theme) {
  body.classList.toggle('dark', theme === 'dark');
  if (themeToggle) themeToggle.textContent = theme === 'dark' ? 'Light' : 'Dark';
}

try {
  applyTheme(localStorage.getItem('supremeBeautyTheme'));
} catch {
  applyTheme('light');
}

themeToggle?.addEventListener('click', () => {
  const theme = body.classList.contains('dark') ? 'light' : 'dark';
  applyTheme(theme);
  try {
    localStorage.setItem('supremeBeautyTheme', theme);
  } catch {
    // The current page still responds when browser storage is unavailable.
  }
});

function setMenu(open) {
  if (!mobileMenu || !navLinks) return;
  navLinks.classList.toggle('open', open);
  mobileMenu.setAttribute('aria-expanded', String(open));
  mobileMenu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}

mobileMenu?.addEventListener('click', () => setMenu(mobileMenu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && mobileMenu?.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    mobileMenu.focus();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('.topbar')) setMenu(false);
});
matchMedia('(max-width: 980px)').addEventListener('change', () => setMenu(false));

// Launch navigation: keep future sections/pages available while hiding their top-level tabs.
navLinks?.querySelectorAll('a').forEach((link) => {
  const destination = new URL(link.href, location.href).pathname.split('/').pop();
  if (['research.html', 'acquisitions.html', 'connect.html'].includes(destination)) {
    link.hidden = true;
  }
  if (destination === 'shop.html') link.textContent = 'Shop';
});

const pageName = (path) => path.split('/').pop().replace(/\.html$/, '') || 'index';
navLinks?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMenu(false));
  if (pageName(link.pathname) === pageName(location.pathname)) link.setAttribute('aria-current', 'page');
});

const revealItems = document.querySelectorAll('.reveal');
if (revealItems.length && 'IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.06 });
  for (const item of revealItems) {
    if (item.getBoundingClientRect().top < innerHeight) {
      item.classList.add('visible');
    } else {
      observer.observe(item);
    }
  }
  body.classList.add('motion-ready');
}

const researchQuery = document.querySelector('#research-query');
if (researchQuery) {
  const groups = [...document.querySelectorAll('.research-grid article')].map((section) => ({
    section,
    details: section.querySelector('details'),
    topic: section.querySelector('h2').textContent.toLowerCase(),
    entries: [...section.querySelectorAll('p:has(a)')].map((row) => ({
      row,
      title: row.textContent.toLowerCase(),
      href: row.querySelector('a').getAttribute('href'),
    })),
  }));
  const status = document.querySelector('#research-status');

  function filterResearch() {
    const words = researchQuery.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = new Set();
    for (const { section, details, topic, entries } of groups) {
      let hasMatch = false;
      for (const { row, title, href } of entries) {
        const show = words.every((word) => title.includes(word) || topic.includes(word));
        row.hidden = !show;
        if (show) {
          matches.add(href);
          hasMatch = true;
        }
      }
      section.hidden = !hasMatch;
      if (hasMatch && words.length && details) details.open = true;
    }
    const count = matches.size;
    status.textContent = count ? `${count} ${count === 1 ? 'article' : 'articles'}` : 'No articles match that search.';
  }

  researchQuery.addEventListener('input', filterResearch);
  filterResearch();
  researchQuery.closest('.research-search').hidden = false;
}

/* Keep the native FormSubmit submission and prevent duplicate sends. */
document.querySelectorAll('.waitlist-form').forEach((form) => {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  const label = button.textContent;
  form.addEventListener('submit', () => {
    button.textContent = 'Submitting…';
    button.disabled = true;
  });
  window.addEventListener('pageshow', () => {
    button.textContent = label;
    button.disabled = false;
  });
});

if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reducedMotion.matches) {
  const spotlight = document.createElement('div');
  spotlight.className = 'cursor-spotlight';
  spotlight.setAttribute('aria-hidden', 'true');
  body.append(spotlight);
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    spotlight.style.left = event.clientX + 'px';
    spotlight.style.top = event.clientY + 'px';
    spotlight.classList.add('is-active');
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => spotlight.classList.remove('is-active'));
  window.addEventListener('blur', () => spotlight.classList.remove('is-active'));
}
