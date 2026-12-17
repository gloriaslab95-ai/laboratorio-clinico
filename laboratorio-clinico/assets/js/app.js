import { supabase } from './supabase-client.js';

// Perfiles clínicos editoriales (carrusel curado para que la página luzca siempre completa y profesional)
const EDITORIAL_PROFILES = [
  {
    id: 'editorial-biometria',
    name: 'Biometría Hemática Completa',
    category_label: 'Hematología',
    description: 'Evaluación integral de serie roja, serie blanca y plaquetas para detectar anemia, infecciones o alteraciones hematológicas.',
    preparation_instructions: 'Ayuno sugerido de 4 a 8 horas (se permite agua simple).',
    delivery_time: 'Mismo día',
    price: 220,
    is_featured: true
  },
  {
    id: 'editorial-quimica-6',
    name: 'Química Sanguínea de 6 Elementos',
    category_label: 'Bioquímica Clínica',
    description: 'Determinación de glucosa, urea, creatinina, ácido úrico, colesterol total y triglicéridos para control metabólico.',
    preparation_instructions: 'Ayuno estricto de 8 a 12 horas antes de la toma.',
    delivery_time: 'Mismo día',
    price: 390,
    is_featured: true
  },
  {
    id: 'editorial-tiroideo',
    name: 'Perfil Tiroideo Completo',
    category_label: 'Endocrinología',
    description: 'Cuantificación hormonal de TSH, T3 libre, T3 total, T4 libre y T4 total para valoración funcional de la glándula tiroides.',
    preparation_instructions: 'Ayuno de 8 horas. Si toma levotiroxina, consultar con su médico antes de ingerirla.',
    delivery_time: '24 horas hábiles',
    price: 680,
    is_featured: true
  },
  {
    id: 'editorial-prenatal',
    name: 'Perfil Prenatal Básico',
    category_label: 'Control Prenatal',
    description: 'Incluye biometría hemática, grupo sanguíneo y factor Rh, glucosa, examen general de orina y VDRL.',
    preparation_instructions: 'Ayuno de 8 horas y primera muestra de orina de la mañana en frasco estéril.',
    delivery_time: 'Mismo día',
    price: 590,
    is_featured: false
  },
  {
    id: 'editorial-lipidos',
    name: 'Perfil de Lípidos Completo',
    category_label: 'Riesgo Cardiovascular',
    description: 'Medición detallada de colesterol total, HDL, LDL, VLDL y triglicéridos para prevención cardiovascular.',
    preparation_instructions: 'Ayuno estricto de 12 horas. Evitar alcohol 48 horas previas.',
    delivery_time: 'Mismo día',
    price: 360,
    is_featured: false
  },
  {
    id: 'editorial-ego',
    name: 'Examen General de Orina (EGO)',
    category_label: 'Uroanálisis',
    description: 'Análisis físico, químico y microscópico del sedimento urinario para evaluación renal y vías urinarias.',
    preparation_instructions: 'Recolectar chorro medio de la primera orina de la mañana en recipiente estéril.',
    delivery_time: 'Mismo día',
    price: 150,
    is_featured: false
  }
];

const state = {
  settings: null,
  categories: [],
  products: [],
  packages: [],
  selectedCategory: 'all',
  searchQuery: '',
  sortBy: 'name-asc',
  activeModalItem: null
};

const els = {
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  categoriesList: document.getElementById('categories-list'),
  featuredCarousel: document.getElementById('featured-carousel'),
  editorialCarousel: document.getElementById('editorial-carousel'),
  packagesCarousel: document.getElementById('packages-carousel'),
  productsGrid: document.getElementById('products-grid'),
  catalogCount: document.getElementById('catalog-count'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  sortSelect: document.getElementById('sort-select'),
  statusBanner: document.getElementById('status-banner'),
  directWhatsappBtn: document.getElementById('direct-whatsapp-btn'),
  floatingWhatsappBtn: document.getElementById('floating-whatsapp-btn'),
  cartDrawer: document.getElementById('cart-drawer'),
  openCartBtn: document.getElementById('open-cart-btn'),
  closeCartBtn: document.getElementById('close-cart-btn'),
  cartBackdrop: document.getElementById('cart-backdrop'),
  // Modal
  studyModal: document.getElementById('study-modal'),
  modalBackdrop: document.getElementById('modal-backdrop'),
  closeModalBtn: document.getElementById('close-modal-btn'),
  modalStudyCat: document.getElementById('modal-study-cat'),
  modalStudyFeatured: document.getElementById('modal-study-featured'),
  modalStudyTitle: document.getElementById('modal-study-title'),
  modalStudyDesc: document.getElementById('modal-study-desc'),
  modalStudyPrep: document.getElementById('modal-study-prep'),
  modalStudyDelivery: document.getElementById('modal-study-delivery'),
  modalIncludedBox: document.getElementById('modal-included-box'),
  modalStudyIncluded: document.getElementById('modal-study-included'),
  modalStudyRegular: document.getElementById('modal-study-regular'),
  modalStudyPrice: document.getElementById('modal-study-price'),
  modalAddBtn: document.getElementById('modal-add-btn')
};

function formatMXN(amount) {
  return (
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(Number(amount || 0)) + ' MXN'
  );
}

function escapeHTML(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/* =========================================================
   MODO CLARO / OSCURO ANIMADO
   ========================================================= */
function initTheme() {
  const saved = localStorage.getItem('gloriaslab_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);

  els.themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('gloriaslab_theme', next);
  });
}

/* =========================================================
   SCROLL REVEAL ANIMATION
   ========================================================= */
function initScrollReveal() {
  const sections = document.querySelectorAll('.reveal-section');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  sections.forEach((sec) => observer.observe(sec));
}

/* =========================================================
   PARTÍCULA VOLADORA AL CARRITO
   ========================================================= */
function animateFlyToCart(sourceBtn) {
  if (!sourceBtn || !els.openCartBtn) return;
  const start = sourceBtn.getBoundingClientRect();
  const end = els.openCartBtn.getBoundingClientRect();

  const particle = document.createElement('div');
  particle.className = 'fly-particle';
  particle.style.left = `${start.left + start.width / 2}px`;
  particle.style.top = `${start.top + start.height / 2}px`;
  document.body.appendChild(particle);

  requestAnimationFrame(() => {
    const dx = end.left + end.width / 2 - (start.left + start.width / 2);
    const dy = end.top + end.height / 2 - (start.top + start.height / 2);
    particle.style.transform = `translate(${dx}px, ${dy}px) scale(0.35)`;
    particle.style.opacity = '0.2';
  });

  els.openCartBtn.classList.remove('bump');
  void els.openCartBtn.offsetWidth;
  els.openCartBtn.classList.add('bump');

  setTimeout(() => particle.remove(), 700);
}

/* =========================================================
   MODAL ANIMADO DE DETALLE DE ESTUDIO
   ========================================================= */
function openStudyModal(item, isPackage = false) {
  state.activeModalItem = { item, isPackage };

  const catName =
    item.category_label ||
    (isPackage
      ? 'Paquete Preventivo'
      : state.categories.find((c) => c.id === item.category_id)?.name || 'Análisis Clínico');

  els.modalStudyCat.textContent = catName;
  els.modalStudyFeatured.classList.toggle('hidden', !item.is_featured);
  els.modalStudyTitle.textContent = item.name;
  els.modalStudyDesc.textContent =
    item.description || 'Estudio clínico procesado bajo estrictos estándares de calidad analítica en GloriasLab.';
  els.modalStudyPrep.textContent =
    item.preparation_instructions || 'Consultar indicaciones de ayuno al confirmar su cita.';
  els.modalStudyDelivery.textContent = item.delivery_time || 'Entrega oportuna (consultar en recepción).';

  if (isPackage && Array.isArray(item.included_names) && item.included_names.length > 0) {
    els.modalIncludedBox.classList.remove('hidden');
    els.modalStudyIncluded.textContent = item.included_names.join(' · ');
  } else {
    els.modalIncludedBox.classList.add('hidden');
  }

  if (isPackage && Number(item.regular_price) > Number(item.price)) {
    els.modalStudyRegular.textContent = formatMXN(item.regular_price);
    els.modalStudyRegular.classList.remove('hidden');
  } else {
    els.modalStudyRegular.classList.add('hidden');
  }

  els.modalStudyPrice.textContent = formatMXN(item.price);
  els.studyModal.classList.remove('hidden');
}

function closeStudyModal() {
  els.studyModal.classList.add('hidden');
  state.activeModalItem = null;
}

/* =========================================================
   CONSTRUCCIÓN DE TARJETAS
   ========================================================= */
function buildCard(item, options = {}) {
  const { isPackage = false, isEditorial = false } = options;

  const categoryName =
    item.category_label ||
    (isPackage
      ? 'Paquete'
      : state.categories.find((c) => c.id === item.category_id)?.name || 'Análisis Clínico');

  const initials = item.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const mediaHtml = item.image_url
    ? `<img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.name)}" loading="lazy" />`
    : `<span class="card-monogram-art">${escapeHTML(initials || 'GL')}</span>`;

  const regularPriceHtml =
    isPackage && Number(item.regular_price) > Number(item.price)
      ? `<span class="price-regular">${formatMXN(item.regular_price)}</span>`
      : '';

  const itemType = isPackage ? 'package' : isEditorial ? 'editorial' : 'product';

  return `
    <article class="card card-clickable" data-open-modal="true" data-type="${itemType}" data-id="${escapeHTML(item.id)}">
      <div class="card-media">${mediaHtml}</div>
      <div class="card-body">
        <div class="card-meta">
          <span class="badge-cat">${escapeHTML(categoryName)}</span>
          ${item.is_featured ? '<span class="badge-featured">Destacado</span>' : ''}
        </div>
        <h3 class="card-title">${escapeHTML(item.name)}</h3>
        ${item.description ? `<p class="card-desc">${escapeHTML(item.description)}</p>` : ''}
        <div class="card-details">
          <p><strong>Preparación:</strong> ${escapeHTML(item.preparation_instructions || 'Consultar indicaciones')}</p>
          <p><strong>Entrega:</strong> ${escapeHTML(item.delivery_time || 'Mismo día / 24 hrs')}</p>
        </div>
      </div>
      <div class="card-footer">
        <div class="price-box">
          ${regularPriceHtml}
          <span class="price-current">${formatMXN(item.price)}</span>
        </div>
        <div class="card-actions-group">
          <button
            type="button"
            class="btn-detail"
            data-open-modal="true"
            data-type="${itemType}"
            data-id="${escapeHTML(item.id)}"
          >
            Detalle
          </button>
          <button
            type="button"
            class="btn-add-sm add-to-cart-btn"
            data-type="${itemType}"
            data-id="${escapeHTML(item.id)}"
          >
            + Solicitar
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderCategories() {
  const buttons = [
    `<button type="button" class="category-pill ${state.selectedCategory === 'all' ? 'active' : ''}" data-category="all">Todos</button>`
  ];

  state.categories.forEach((cat) => {
    const active = state.selectedCategory === cat.id ? 'active' : '';
    buttons.push(
      `<button type="button" class="category-pill ${active}" data-category="${escapeHTML(cat.id)}">${escapeHTML(cat.name)}</button>`
    );
  });

  els.categoriesList.innerHTML = buttons.join('');
}

function getFilteredProducts() {
  const q = state.searchQuery.trim().toLowerCase();
  const baseList = state.products.length > 0 ? state.products : EDITORIAL_PROFILES;

  const filtered = baseList.filter((p) => {
    const matchesCat = state.selectedCategory === 'all' || p.category_id === state.selectedCategory;
    if (!matchesCat) return false;
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    );
  });

  filtered.sort((a, b) => {
    if (state.sortBy === 'name-asc') return a.name.localeCompare(b.name, 'es');
    if (state.sortBy === 'name-desc') return b.name.localeCompare(a.name, 'es');
    if (state.sortBy === 'price-asc') return Number(a.price) - Number(b.price);
    if (state.sortBy === 'price-desc') return Number(b.price) - Number(a.price);
    return 0;
  });

  return filtered;
}

function renderAllViews() {
  // 1. Carrusel Destacados (de BD o respaldo editorial)
  const dbFeatured = state.products.filter((p) => p.is_featured);
  if (dbFeatured.length > 0) {
    els.featuredCarousel.innerHTML = dbFeatured.map((p) => buildCard(p)).join('');
  } else {
    els.featuredCarousel.innerHTML = EDITORIAL_PROFILES.slice(0, 4)
      .map((p) => buildCard(p, { isEditorial: true }))
      .join('');
  }

  // 2. Carrusel Perfiles Recomendados (Curaduría)
  els.editorialCarousel.innerHTML = EDITORIAL_PROFILES.map((p) =>
    buildCard(p, { isEditorial: true })
  ).join('');

  // 3. Catálogo general
  const catalogList = getFilteredProducts();
  const isFallback = state.products.length === 0;
  els.catalogCount.textContent = `${catalogList.length} ${catalogList.length === 1 ? 'estudio disponible' : 'estudios disponibles'}`;
  els.productsGrid.innerHTML =
    catalogList.length > 0
      ? catalogList.map((p) => buildCard(p, { isEditorial: isFallback })).join('')
      : '<p class="state-msg">No se encontraron estudios con ese criterio de búsqueda.</p>';

  // 4. Carrusel Paquetes
  if (state.packages.length > 0) {
    els.packagesCarousel.innerHTML = state.packages
      .map((pkg) => buildCard(pkg, { isPackage: true }))
      .join('');
  } else {
    els.packagesCarousel.innerHTML = EDITORIAL_PROFILES.slice(2, 6)
      .map((p) => buildCard(p, { isEditorial: true }))
      .join('');
  }
}

function renderWhatsAppButtons() {
  const s = state.settings;
  const rawNumber = s?.whatsapp_number || '522949427536';
  const digits = rawNumber.replace(/\D/g, '');
  const enabled = s ? s.whatsapp_enabled !== false : true;

  if (enabled && digits.length >= 10) {
    const text = encodeURIComponent(
      s?.whatsapp_intro_message || 'Hola GloriasLab, deseo solicitar información sobre estudios clínicos.'
    );
    const waUrl = `https://wa.me/${digits}?text=${text}`;
    els.directWhatsappBtn.href = waUrl;
    els.directWhatsappBtn.classList.remove('hidden');
    els.floatingWhatsappBtn.href = waUrl;
    els.floatingWhatsappBtn.classList.remove('hidden');
  }
}

function findItemByTypeAndId(type, id) {
  if (type === 'package') {
    return { item: state.packages.find((x) => x.id === id), isPackage: true };
  }
  if (type === 'editorial') {
    return { item: EDITORIAL_PROFILES.find((x) => x.id === id), isPackage: false };
  }
  return {
    item: state.products.find((x) => x.id === id) || EDITORIAL_PROFILES.find((x) => x.id === id),
    isPackage: false
  };
}

async function loadData() {
  try {
    const [settingsRes, categoriesRes, productsRes, packagesRes, pkgItemsRes] = await Promise.all([
      supabase.from('settings').select('whatsapp_number, whatsapp_enabled, whatsapp_intro_message').eq('id', 1).maybeSingle(),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      supabase.from('products').select('*').eq('is_active', true).order('name', { ascending: true }),
      supabase.from('packages').select('*').eq('is_active', true).order('name', { ascending: true }),
      supabase.from('package_items').select('package_id, product_id')
    ]);

    state.settings = settingsRes.data || null;
    state.categories = categoriesRes.data || [];
    state.products = productsRes.data || [];

    const productMap = new Map(state.products.map((p) => [p.id, p.name]));
    const itemsByPkg = new Map();
    if (Array.isArray(pkgItemsRes.data)) {
      pkgItemsRes.data.forEach((row) => {
        const name = productMap.get(row.product_id);
        if (name) {
          const arr = itemsByPkg.get(row.package_id) || [];
          arr.push(name);
          itemsByPkg.set(row.package_id, arr);
        }
      });
    }

    state.packages = (packagesRes.data || []).map((pkg) => ({
      ...pkg,
      included_names: itemsByPkg.get(pkg.id) || []
    }));

    // Exponer catálogo combinado globalmente para el carrito
    window.__GLORIASLAB_CATALOG__ = {
      products: [...state.products, ...EDITORIAL_PROFILES],
      packages: state.packages,
      settings: state.settings
    };

    renderWhatsAppButtons();
    renderCategories();
    renderAllViews();
  } catch (err) {
    console.error('Cargando modo respaldo:', err);
    window.__GLORIASLAB_CATALOG__ = {
      products: EDITORIAL_PROFILES,
      packages: [],
      settings: null
    };
    renderWhatsAppButtons();
    renderAllViews();
  }
}

function bindEvents() {
  // Flechas de carruseles
  document.querySelectorAll('.carousel-arrow').forEach((btn) => {
    btn.addEventListener('click', () => {
      const track = document.getElementById(btn.dataset.carousel);
      if (!track) return;
      const dir = Number(btn.dataset.dir || 1);
      track.scrollBy({ left: dir * 340, behavior: 'smooth' });
    });
  });

  // Categorías
  els.categoriesList.addEventListener('click', (e) => {
    const pill = e.target.closest('.category-pill');
    if (!pill) return;
    state.selectedCategory = pill.dataset.category;
    renderCategories();
    renderAllViews();
  });

  // Buscador
  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    els.clearSearchBtn.classList.toggle('hidden', !state.searchQuery.trim());
    renderAllViews();
  });

  els.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    els.clearSearchBtn.classList.add('hidden');
    renderAllViews();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderAllViews();
  });

  // Delegación: Agregar al carrito vs Abrir Modal
  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('.add-to-cart-btn');
    if (addBtn) {
      e.stopPropagation();
      animateFlyToCart(addBtn);
      document.dispatchEvent(
        new CustomEvent('lab:add-to-cart', {
          detail: {
            type: addBtn.dataset.type,
            id: addBtn.dataset.id
          }
        })
      );
      return;
    }

    const modalTrigger = e.target.closest('[data-open-modal="true"]');
    if (modalTrigger) {
      const found = findItemByTypeAndId(modalTrigger.dataset.type, modalTrigger.dataset.id);
      if (found?.item) {
        openStudyModal(found.item, found.isPackage);
      }
    }
  });

  // Modal controls
  els.closeModalBtn.addEventListener('click', closeStudyModal);
  els.modalBackdrop.addEventListener('click', closeStudyModal);
  els.modalAddBtn.addEventListener('click', () => {
    if (!state.activeModalItem) return;
    const { item, isPackage } = state.activeModalItem;
    animateFlyToCart(els.modalAddBtn);
    document.dispatchEvent(
      new CustomEvent('lab:add-to-cart', {
        detail: {
          type: isPackage ? 'package' : 'product',
          id: item.id
        }
      })
    );
    closeStudyModal();
  });

  // Carrito Drawer
  els.openCartBtn.addEventListener('click', () => els.cartDrawer.classList.remove('hidden'));
  els.closeCartBtn.addEventListener('click', () => els.cartDrawer.classList.add('hidden'));
  els.cartBackdrop.addEventListener('click', () => els.cartDrawer.classList.add('hidden'));
}

initTheme();
initScrollReveal();
bindEvents();
loadData();
