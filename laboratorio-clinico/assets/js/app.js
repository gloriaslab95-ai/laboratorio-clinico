import { supabase } from './supabase-client.js';

const state = {
  settings: null,
  categories: [],
  products: [],
  packages: [],
  selectedCategory: 'all',
  searchQuery: '',
  sortBy: 'name-asc'
};

const els = {
  brandLogo: document.getElementById('brand-logo'),
  brandMark: document.getElementById('brand-mark'),
  brandName: document.getElementById('brand-name'),
  heroTitle: document.getElementById('hero-title'),
  heroSubtitle: document.getElementById('hero-subtitle'),
  heroImage: document.getElementById('hero-image'),
  heroPlaceholder: document.getElementById('hero-placeholder'),
  categoriesList: document.getElementById('categories-list'),
  featuredGrid: document.getElementById('featured-grid'),
  productsGrid: document.getElementById('products-grid'),
  packagesGrid: document.getElementById('packages-grid'),
  catalogCount: document.getElementById('catalog-count'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  sortSelect: document.getElementById('sort-select'),
  statusBanner: document.getElementById('status-banner'),
  aboutTitle: document.getElementById('about-title'),
  aboutText: document.getElementById('about-text'),
  labAddress: document.getElementById('lab-address'),
  labSchedule: document.getElementById('lab-schedule'),
  labContactInfo: document.getElementById('lab-contact-info'),
  mapContainer: document.getElementById('map-container'),
  directWhatsappBtn: document.getElementById('direct-whatsapp-btn'),
  floatingWhatsappBtn: document.getElementById('floating-whatsapp-btn'),
  footerLabName: document.getElementById('footer-lab-name'),
  footerPrivacy: document.getElementById('footer-privacy'),
  footerContact: document.getElementById('footer-contact'),
  footerSocial: document.getElementById('footer-social'),
  cartDrawer: document.getElementById('cart-drawer'),
  openCartBtn: document.getElementById('open-cart-btn'),
  closeCartBtn: document.getElementById('close-cart-btn'),
  cartBackdrop: document.getElementById('cart-backdrop')
};

function formatMXN(amount) {
  const num = Number(amount || 0);
  return (
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(num) + ' MXN'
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

function showError(msg) {
  els.statusBanner.textContent = msg;
  els.statusBanner.classList.remove('hidden');
}

function hideError() {
  els.statusBanner.classList.add('hidden');
}

function syncSeoMetadata(s, labName) {
  const pageTitle = `${labName} | Estudios y Análisis Médicos`;
  document.title = pageTitle;

  const descText = (s.about_text || 'Laboratorio de análisis clínicos y estudios médicos.').slice(0, 160);
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', descText);
  }

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    ogTitle.setAttribute('content', pageTitle);
  }

  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) {
    ogDesc.setAttribute('content', descText);
  }

  const schemaEl = document.getElementById('lab-schema-jsonld');
  if (schemaEl) {
    const schemaData = {
      '@context': 'https://schema.org',
      '@type': 'DiagnosticLab',
      name: labName,
      description: s.about_text || 'Laboratorio de análisis clínicos.',
      telephone: s.phone || undefined,
      email: s.email || undefined,
      address: s.address || undefined,
      image: s.logo_url || s.hero_image_url || undefined,
      url: window.location.origin
    };
    schemaEl.textContent = JSON.stringify(schemaData);
  }
}

function renderSettings() {
  const s = state.settings;
  if (!s) return;

  const labName = s.lab_name || 'Laboratorio Clínico';
  syncSeoMetadata(s, labName);

  els.brandName.textContent = labName;
  els.footerLabName.textContent = labName;

  if (s.logo_url) {
    els.brandLogo.src = s.logo_url;
    els.brandLogo.alt = labName;
    els.brandLogo.classList.remove('hidden');
    els.brandMark.classList.add('hidden');
  }

  els.heroTitle.textContent = s.hero_title || 'Análisis clínicos precisos y confiables';
  els.heroSubtitle.textContent = s.hero_subtitle || '';

  if (s.hero_image_url) {
    els.heroImage.src = s.hero_image_url;
    els.heroImage.alt = labName;
    els.heroImage.classList.remove('hidden');
    els.heroPlaceholder.classList.add('hidden');
  }

  els.aboutTitle.textContent = s.about_title || 'Sobre Nosotros';
  els.aboutText.textContent = s.about_text || '';
  els.labAddress.textContent = s.address || 'Por configurar desde el panel administrativo.';
  els.labSchedule.textContent = s.schedule || 'Lunes a Sábado: 7:00 AM - 7:00 PM';

  const contactParts = [];
  if (s.phone) contactParts.push(`Tel: ${s.phone}`);
  if (s.email) contactParts.push(`Correo: ${s.email}`);
  els.labContactInfo.textContent = contactParts.join(' · ') || 'Consulta nuestros canales de atención.';
  els.footerContact.textContent = contactParts.join(' · ');

  if (s.privacy_notice) {
    els.footerPrivacy.textContent = s.privacy_notice;
  }

  els.footerSocial.innerHTML = '';
  [
    { label: 'Facebook', url: s.facebook_url },
    { label: 'Instagram', url: s.instagram_url }
  ].forEach((net) => {
    if (net.url && /^https?:\/\//i.test(net.url)) {
      const a = document.createElement('a');
      a.href = net.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = net.label;
      els.footerSocial.appendChild(a);
    }
  });

  if (s.google_maps_embed) {
    if (s.google_maps_embed.includes('<iframe') && s.google_maps_embed.includes('google.com/maps')) {
      els.mapContainer.innerHTML = s.google_maps_embed;
    } else if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps/i.test(s.google_maps_embed)) {
      const link = document.createElement('a');
      link.href = s.google_maps_embed;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'btn btn-primary';
      link.textContent = 'Ver ubicación en Google Maps';
      els.mapContainer.innerHTML = '';
      els.mapContainer.appendChild(link);
    }
  }

  const digits = (s.whatsapp_number || '').replace(/\D/g, '');
  if (s.whatsapp_enabled && digits.length >= 10) {
    const text = encodeURIComponent(
      s.whatsapp_intro_message || 'Hola, deseo solicitar información sobre estudios clínicos.'
    );
    const waUrl = `https://wa.me/${digits}?text=${text}`;
    els.directWhatsappBtn.href = waUrl;
    els.directWhatsappBtn.classList.remove('hidden');
    els.floatingWhatsappBtn.href = waUrl;
    els.floatingWhatsappBtn.classList.remove('hidden');
  } else {
    els.directWhatsappBtn.classList.add('hidden');
    els.floatingWhatsappBtn.classList.add('hidden');
  }
}

function renderCategories() {
  const buttons = [
    `<button type="button" class="category-pill ${state.selectedCategory === 'all' ? 'active' : ''}" data-category="all">Todos</button>`
  ];

  state.categories.forEach((cat) => {
    const activeClass = state.selectedCategory === cat.id ? 'active' : '';
    buttons.push(
      `<button type="button" class="category-pill ${activeClass}" data-category="${escapeHTML(cat.id)}">${escapeHTML(cat.name)}</button>`
    );
  });

  els.categoriesList.innerHTML = buttons.join('');
}

function buildProductCard(item, isPackage = false) {
  const categoryName = isPackage
    ? 'Paquete promocional'
    : state.categories.find((c) => c.id === item.category_id)?.name || 'Estudio clínico';

  const mediaHtml = item.image_url
    ? `<img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.name)}" loading="lazy" />`
    : `<span class="card-icon-fallback">${isPackage ? '★' : '+'}</span>`;

  const detailsLines = [];
  if (item.preparation_instructions) {
    detailsLines.push(`<p><strong>Preparación:</strong> ${escapeHTML(item.preparation_instructions)}</p>`);
  }
  if (item.delivery_time) {
    detailsLines.push(`<p><strong>Entrega estimada:</strong> ${escapeHTML(item.delivery_time)}</p>`);
  }
  if (isPackage && Array.isArray(item.included_names) && item.included_names.length > 0) {
    detailsLines.push(`<p><strong>Incluye:</strong> ${escapeHTML(item.included_names.join(', '))}</p>`);
  }

  const regularPriceHtml =
    isPackage && Number(item.regular_price) > Number(item.price)
      ? `<span class="price-regular">${formatMXN(item.regular_price)}</span>`
      : '';

  return `
    <article class="card">
      <div class="card-media">${mediaHtml}</div>
      <div class="card-body">
        <div class="card-meta">
          <span class="badge-cat">${escapeHTML(categoryName)}</span>
          ${item.is_featured ? '<span class="badge-featured">Destacado</span>' : ''}
        </div>
        <h3 class="card-title">${escapeHTML(item.name)}</h3>
        ${item.description ? `<p class="card-desc">${escapeHTML(item.description)}</p>` : ''}
        ${detailsLines.length > 0 ? `<div class="card-details">${detailsLines.join('')}</div>` : ''}
      </div>
      <div class="card-footer">
        <div class="price-box">
          ${regularPriceHtml}
          <span class="price-current">${formatMXN(item.price)}</span>
        </div>
        <button
          type="button"
          class="btn btn-primary add-to-cart-btn"
          data-type="${isPackage ? 'package' : 'product'}"
          data-id="${escapeHTML(item.id)}"
        >
          Agregar al carrito
        </button>
      </div>
    </article>
  `;
}

function getFilteredAndSortedProducts() {
  const q = state.searchQuery.trim().toLowerCase();

  const list = state.products.filter((p) => {
    const matchesCategory = state.selectedCategory === 'all' || p.category_id === state.selectedCategory;
    if (!matchesCategory) return false;
    if (!q) return true;

    const catName = state.categories.find((c) => c.id === p.category_id)?.name || '';
    return (
      p.name.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q) ||
      catName.toLowerCase().includes(q)
    );
  });

  list.sort((a, b) => {
    if (state.sortBy === 'name-asc') return a.name.localeCompare(b.name, 'es');
    if (state.sortBy === 'name-desc') return b.name.localeCompare(a.name, 'es');
    if (state.sortBy === 'price-asc') return Number(a.price) - Number(b.price);
    if (state.sortBy === 'price-desc') return Number(b.price) - Number(a.price);
    return 0;
  });

  return list;
}

function renderCatalog() {
  const featured = state.products.filter((p) => p.is_featured);
  els.featuredGrid.innerHTML =
    featured.length > 0
      ? featured.map((p) => buildProductCard(p, false)).join('')
      : '<p class="state-msg">No hay estudios destacados por el momento.</p>';

  const filtered = getFilteredAndSortedProducts();
  els.catalogCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'estudio disponible' : 'estudios disponibles'}`;

  els.productsGrid.innerHTML =
    filtered.length > 0
      ? filtered.map((p) => buildProductCard(p, false)).join('')
      : '<p class="state-msg">No se encontraron estudios con los criterios seleccionados.</p>';

  els.packagesGrid.innerHTML =
    state.packages.length > 0
      ? state.packages.map((pkg) => buildProductCard(pkg, true)).join('')
      : '<p class="state-msg">Aún no hay paquetes activos.</p>';
}

async function loadData() {
  hideError();

  try {
    const [settingsRes, categoriesRes, productsRes, packagesRes, pkgItemsRes] = await Promise.all([
      supabase.from('settings').select('*').eq('id', 1).single(),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      supabase.from('products').select('*').eq('is_active', true).order('name', { ascending: true }),
      supabase.from('packages').select('*').eq('is_active', true).order('name', { ascending: true }),
      supabase.from('package_items').select('package_id, product_id')
    ]);

    if (settingsRes.error) throw settingsRes.error;
    if (categoriesRes.error) throw categoriesRes.error;
    if (productsRes.error) throw productsRes.error;
    if (packagesRes.error) throw packagesRes.error;

    state.settings = settingsRes.data;
    state.categories = categoriesRes.data || [];
    state.products = productsRes.data || [];

    const productMap = new Map(state.products.map((p) => [p.id, p.name]));
    const itemsByPkg = new Map();

    if (!pkgItemsRes.error && Array.isArray(pkgItemsRes.data)) {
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

    renderSettings();
    renderCategories();
    renderCatalog();
  } catch (err) {
    console.error('Error al cargar datos de Supabase:', err);
    showError('No fue posible cargar la información del laboratorio. Verifica la conexión y configuración de Supabase.');
    els.productsGrid.innerHTML = '<p class="state-msg">Error al cargar el catálogo.</p>';
    els.packagesGrid.innerHTML = '<p class="state-msg">Error al cargar paquetes.</p>';
  }
}

function bindEvents() {
  els.categoriesList.addEventListener('click', (e) => {
    const btn = e.target.closest('.category-pill');
    if (!btn) return;
    state.selectedCategory = btn.dataset.category;
    renderCategories();
    renderCatalog();
  });

  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    els.clearSearchBtn.classList.toggle('hidden', !state.searchQuery.trim());
    renderCatalog();
  });

  els.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    els.clearSearchBtn.classList.add('hidden');
    renderCatalog();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderCatalog();
  });

  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('.add-to-cart-btn');
    if (!addBtn) return;
    document.dispatchEvent(
      new CustomEvent('lab:add-to-cart', {
        detail: {
          type: addBtn.dataset.type,
          id: addBtn.dataset.id
        }
      })
    );
  });

  els.openCartBtn.addEventListener('click', () => els.cartDrawer.classList.remove('hidden'));
  els.closeCartBtn.addEventListener('click', () => els.cartDrawer.classList.add('hidden'));
  els.cartBackdrop.addEventListener('click', () => els.cartDrawer.classList.add('hidden'));
}

bindEvents();
loadData();
