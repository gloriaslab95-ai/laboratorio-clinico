import { supabase } from './supabase-client.js';
import { SUPABASE_CONFIG } from './config.js';

const state = {
  user: null,
  adminProfile: null,
  categories: [],
  products: [],
  packages: [],
  packageItems: [],
  orders: [],
  settings: null,
  adminUsers: []
};

const els = {
  loginView: document.getElementById('login-view'),
  dashboardView: document.getElementById('dashboard-view'),
  loginForm: document.getElementById('login-form'),
  loginAlert: document.getElementById('login-alert'),
  topbarTitle: document.getElementById('topbar-title'),
  topbarEmail: document.getElementById('topbar-user-email'),
  sidebarRole: document.getElementById('sidebar-user-role'),
  sidebarLabName: document.getElementById('sidebar-lab-name'),
  toast: document.getElementById('admin-toast')
};

const TAB_TITLES = {
  inicio: 'A. Resumen General',
  estudios: 'B. Gestión de Estudios Clínicos',
  categorias: 'C. Categorías de Estudios',
  paquetes: 'D. Paquetes y Promociones',
  pedidos: 'E. Solicitudes y Pedidos',
  whatsapp: 'F. Configuración de WhatsApp',
  laboratorio: 'G. Información del Laboratorio',
  contenido: 'H. Diseño y Contenido',
  usuarios: 'I. Usuarios y Permisos'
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

function slugify(text) {
  return (
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    Math.random().toString(36).slice(2, 6)
  );
}

function showToast(msg, isError = false) {
  els.toast.textContent = msg;
  els.toast.className = `alert ${isError ? 'alert-error' : 'alert-ok'}`;
  els.toast.classList.remove('hidden');
  setTimeout(() => els.toast.classList.add('hidden'), 4500);
}

async function uploadImageIfSelected(fileInput, folder) {
  const file = fileInput?.files?.[0];
  if (!file) return null;

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from(SUPABASE_CONFIG.storageBucket)
    .upload(filePath, file, { upsert: false });

  if (uploadErr) throw uploadErr;

  const { data } = supabase.storage
    .from(SUPABASE_CONFIG.storageBucket)
    .getPublicUrl(filePath);

  return data.publicUrl;
}

// ============================================================================
// AUTENTICACIÓN Y PROTECCIÓN DE RUTA
// ============================================================================
async function verifyAdminSession() {
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData?.session?.user;

  if (!user) {
    els.loginView.classList.remove('hidden');
    els.dashboardView.classList.add('hidden');
    return false;
  }

  const { data: profile, error } = await supabase
    .from('admin_users')
    .select('*')
    .eq('id', user.id)
    .eq('is_active', true)
    .single();

  if (error || !profile) {
    await supabase.auth.signOut();
    els.loginAlert.textContent = 'Tu cuenta no tiene permisos de administrador activo.';
    els.loginAlert.classList.remove('hidden');
    els.loginView.classList.remove('hidden');
    els.dashboardView.classList.add('hidden');
    return false;
  }

  state.user = user;
  state.adminProfile = profile;
  els.topbarEmail.textContent = profile.email;
  els.sidebarRole.textContent = `Rol: ${profile.role}`;

  els.loginView.classList.add('hidden');
  els.dashboardView.classList.remove('hidden');
  await loadAllDashboardData();
  return true;
}

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.loginAlert.classList.add('hidden');

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    els.loginAlert.textContent = 'Credenciales incorrectas o usuario no autorizado.';
    els.loginAlert.classList.remove('hidden');
    return;
  }

  await verifyAdminSession();
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await supabase.auth.signOut();
  location.reload();
});

// ============================================================================
// NAVEGACIÓN DE PESTAÑAS
// ============================================================================
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');

    document.querySelectorAll('.tab-panel').forEach((panel) => panel.classList.add('hidden'));
    document.getElementById(`tab-${tab}`)?.classList.remove('hidden');
    els.topbarTitle.textContent = TAB_TITLES[tab] || 'Dashboard';
  });
});

// ============================================================================
// CARGA DE DATOS DEL DASHBOARD
// ============================================================================
async function loadAllDashboardData() {
  try {
    const [catRes, prodRes, pkgRes, pkgItemsRes, ordRes, setRes, usrRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('products').select('*').order('name', { ascending: true }),
      supabase.from('packages').select('*').order('name', { ascending: true }),
      supabase.from('package_items').select('*'),
      supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }),
      supabase.from('settings').select('*').eq('id', 1).single(),
      supabase.from('admin_users').select('*').order('created_at', { ascending: true })
    ]);

    state.categories = catRes.data || [];
    state.products = prodRes.data || [];
    state.packages = pkgRes.data || [];
    state.packageItems = pkgItemsRes.data || [];
    state.orders = ordRes.data || [];
    state.settings = setRes.data || null;
    state.adminUsers = usrRes.data || [];

    renderOverview();
    renderCategoriesModule();
    renderProductsModule();
    renderPackagesModule();
    renderOrdersModule();
    renderSettingsForms();
    renderUsersModule();
  } catch (err) {
    console.error('Error cargando dashboard:', err);
    showToast('Error al cargar información del panel.', true);
  }
}

// ============================================================================
// MÓDULO A: INICIO
// ============================================================================
function renderOverview() {
  const totalOrders = state.orders.length;
  const pendingOrders = state.orders.filter((o) => o.status === 'Pendiente').length;
  const confirmedOrders = state.orders.filter((o) => o.status === 'Confirmado' || o.status === 'Atendido').length;
  const activeProducts = state.products.filter((p) => p.is_active).length;

  document.getElementById('stat-total-orders').textContent = String(totalOrders);
  document.getElementById('stat-pending-orders').textContent = String(pendingOrders);
  document.getElementById('stat-confirmed-orders').textContent = String(confirmedOrders);
  document.getElementById('stat-active-products').textContent = String(activeProducts);

  // Estudios más solicitados
  const counts = new Map();
  state.orders.forEach((ord) => {
    (ord.order_items || []).forEach((it) => {
      counts.set(it.item_name, (counts.get(it.item_name) || 0) + Number(it.quantity || 1));
    });
  });

  const sortedTop = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const topEl = document.getElementById('top-studies-list');
  topEl.innerHTML =
    sortedTop.length > 0
      ? sortedTop
          .map(
            ([name, qty]) =>
              `<div class="list-row"><span>${escapeHTML(name)}</span><strong>${qty} solic.</strong></div>`
          )
          .join('')
      : '<p class="muted">Aún no hay estudios solicitados.</p>';

  // Solicitudes recientes
  const recentEl = document.getElementById('recent-orders-list');
  const recent = state.orders.slice(0, 6);
  recentEl.innerHTML =
    recent.length > 0
      ? recent
          .map(
            (o) =>
              `<div class="list-row"><span><strong>${escapeHTML(o.folio)}</strong> · ${escapeHTML(o.status)}</span><strong>${formatMXN(o.total_amount)}</strong></div>`
          )
          .join('')
      : '<p class="muted">No hay solicitudes recientes.</p>';
}

// ============================================================================
// MÓDULO B: ESTUDIOS CLÍNICOS
// ============================================================================
function renderProductsModule() {
  const catSelect = document.getElementById('prod-category');
  catSelect.innerHTML = state.categories
    .map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`)
    .join('');

  const q = (document.getElementById('admin-prod-search').value || '').toLowerCase();
  const tbody = document.getElementById('admin-products-tbody');

  const filtered = state.products.filter((p) => p.name.toLowerCase().includes(q));

  tbody.innerHTML = filtered
    .map((p) => {
      const catName = state.categories.find((c) => c.id === p.category_id)?.name || 'Sin categoría';
      return `
        <tr>
          <td><strong>${escapeHTML(p.name)}</strong>${p.is_featured ? ' ★' : ''}</td>
          <td>${escapeHTML(catName)}</td>
          <td>${formatMXN(p.price)}</td>
          <td><span class="pill ${p.is_active ? 'pill-ok' : 'pill-off'}">${p.is_active ? 'Activo' : 'Inactivo'}</span></td>
          <td>
            <button type="button" class="btn btn-ghost btn-sm edit-prod-btn" data-id="${p.id}">Editar</button>
            <button type="button" class="btn btn-danger btn-sm del-prod-btn" data-id="${p.id}">Eliminar</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

document.getElementById('admin-prod-search').addEventListener('input', renderProductsModule);

document.getElementById('product-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const id = document.getElementById('prod-id').value;
    const name = document.getElementById('prod-name').value.trim();
    const uploadedUrl = await uploadImageIfSelected(document.getElementById('prod-image-file'), 'products');
    const imageUrl = uploadedUrl || document.getElementById('prod-image-url').value.trim() || null;

    const payload = {
      name,
      category_id: document.getElementById('prod-category').value || null,
      price: Number(document.getElementById('prod-price').value),
      delivery_time: document.getElementById('prod-delivery').value.trim() || null,
      description: document.getElementById('prod-desc').value.trim() || null,
      preparation_instructions: document.getElementById('prod-prep').value.trim() || null,
      image_url: imageUrl,
      is_featured: document.getElementById('prod-featured').checked,
      is_active: document.getElementById('prod-active').checked
    };

    if (id) {
      const { error } = await supabase.from('products').update(payload).eq('id', id);
      if (error) throw error;
      showToast('Estudio actualizado correctamente.');
    } else {
      payload.slug = slugify(name);
      const { error } = await supabase.from('products').insert(payload);
      if (error) throw error;
      showToast('Estudio creado correctamente.');
    }

    resetProductForm();
    await loadAllDashboardData();
  } catch (err) {
    showToast(err.message || 'Error al guardar el estudio.', true);
  }
});

function resetProductForm() {
  document.getElementById('product-form').reset();
  document.getElementById('prod-id').value = '';
  document.getElementById('prod-active').checked = true;
  document.getElementById('product-form-title').textContent = 'Nuevo estudio clínico';
}

document.getElementById('reset-product-btn').addEventListener('click', resetProductForm);

document.getElementById('admin-products-tbody').addEventListener('click', async (e) => {
  const editBtn = e.target.closest('.edit-prod-btn');
  if (editBtn) {
    const p = state.products.find((item) => item.id === editBtn.dataset.id);
    if (!p) return;
    document.getElementById('prod-id').value = p.id;
    document.getElementById('prod-name').value = p.name;
    document.getElementById('prod-category').value = p.category_id || '';
    document.getElementById('prod-price').value = p.price;
    document.getElementById('prod-delivery').value = p.delivery_time || '';
    document.getElementById('prod-desc').value = p.description || '';
    document.getElementById('prod-prep').value = p.preparation_instructions || '';
    document.getElementById('prod-image-url').value = p.image_url || '';
    document.getElementById('prod-featured').checked = Boolean(p.is_featured);
    document.getElementById('prod-active').checked = Boolean(p.is_active);
    document.getElementById('product-form-title').textContent = `Editando: ${p.name}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  const delBtn = e.target.closest('.del-prod-btn');
  if (delBtn && confirm('¿Seguro que deseas eliminar este estudio?')) {
    const { error } = await supabase.from('products').delete().eq('id', delBtn.dataset.id);
    if (error) return showToast(error.message, true);
    showToast('Estudio eliminado.');
    await loadAllDashboardData();
  }
});

// ============================================================================
// MÓDULO C: CATEGORÍAS
// ============================================================================
function renderCategoriesModule() {
  const tbody = document.getElementById('admin-categories-tbody');
  tbody.innerHTML = state.categories
    .map(
      (c) => `
      <tr>
        <td>${c.sort_order}</td>
        <td><strong>${escapeHTML(c.name)}</strong></td>
        <td><span class="pill ${c.is_active ? 'pill-ok' : 'pill-off'}">${c.is_active ? 'Activa' : 'Inactiva'}</span></td>
        <td>
          <button type="button" class="btn btn-ghost btn-sm edit-cat-btn" data-id="${c.id}">Editar</button>
          <button type="button" class="btn btn-danger btn-sm del-cat-btn" data-id="${c.id}">Eliminar</button>
        </td>
      </tr>
    `
    )
    .join('');
}

document.getElementById('category-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const id = document.getElementById('cat-id').value;
    const name = document.getElementById('cat-name').value.trim();
    const uploadedUrl = await uploadImageIfSelected(document.getElementById('cat-image-file'), 'categories');
    const imageUrl = uploadedUrl || document.getElementById('cat-image-url').value.trim() || null;

    const payload = {
      name,
      sort_order: Number(document.getElementById('cat-order').value || 0),
      image_url: imageUrl,
      is_active: document.getElementById('cat-active').checked
    };

    if (id) {
      const { error } = await supabase.from('categories').update(payload).eq('id', id);
      if (error) throw error;
      showToast('Categoría actualizada.');
    } else {
      payload.slug = slugify(name);
      const { error } = await supabase.from('categories').insert(payload);
      if (error) throw error;
      showToast('Categoría creada.');
    }

    document.getElementById('category-form').reset();
    document.getElementById('cat-id').value = '';
    document.getElementById('cat-active').checked = true;
    document.getElementById('cat-form-title').textContent = 'Nueva categoría';
    await loadAllDashboardData();
  } catch (err) {
    showToast(err.message || 'Error al guardar categoría.', true);
  }
});

document.getElementById('reset-cat-btn').addEventListener('click', () => {
  document.getElementById('category-form').reset();
  document.getElementById('cat-id').value = '';
  document.getElementById('cat-active').checked = true;
  document.getElementById('cat-form-title').textContent = 'Nueva categoría';
});

document.getElementById('admin-categories-tbody').addEventListener('click', async (e) => {
  const editBtn = e.target.closest('.edit-cat-btn');
  if (editBtn) {
    const c = state.categories.find((item) => item.id === editBtn.dataset.id);
    if (!c) return;
    document.getElementById('cat-id').value = c.id;
    document.getElementById('cat-name').value = c.name;
    document.getElementById('cat-order').value = c.sort_order;
    document.getElementById('cat-image-url').value = c.image_url || '';
    document.getElementById('cat-active').checked = Boolean(c.is_active);
    document.getElementById('cat-form-title').textContent = `Editando: ${c.name}`;
    return;
  }

  const delBtn = e.target.closest('.del-cat-btn');
  if (delBtn && confirm('¿Eliminar esta categoría?')) {
    const { error } = await supabase.from('categories').delete().eq('id', delBtn.dataset.id);
    if (error) return showToast(error.message, true);
    showToast('Categoría eliminada.');
    await loadAllDashboardData();
  }
});

// ============================================================================
// MÓDULO D: PAQUETES Y PROMOCIONES
// ============================================================================
function renderPackagesModule() {
  const checklist = document.getElementById('pkg-products-checklist');
  checklist.innerHTML = state.products
    .map(
      (p) => `
      <label class="check-label">
        <input type="checkbox" name="pkg-product" value="${escapeHTML(p.id)}" />
        <span>${escapeHTML(p.name)}</span>
      </label>
    `
    )
    .join('');

  const prodMap = new Map(state.products.map((p) => [p.id, p.name]));
  const tbody = document.getElementById('admin-packages-tbody');

  tbody.innerHTML = state.packages
    .map((pkg) => {
      const included = state.packageItems
        .filter((pi) => pi.package_id === pkg.id)
        .map((pi) => prodMap.get(pi.product_id))
        .filter(Boolean);

      return `
        <tr>
          <td><strong>${escapeHTML(pkg.name)}</strong></td>
          <td>${formatMXN(pkg.price)}</td>
          <td>${escapeHTML(included.join(', ') || 'Sin estudios asignados')}</td>
          <td><span class="pill ${pkg.is_active ? 'pill-ok' : 'pill-off'}">${pkg.is_active ? 'Activo' : 'Inactivo'}</span></td>
          <td>
            <button type="button" class="btn btn-ghost btn-sm edit-pkg-btn" data-id="${pkg.id}">Editar</button>
            <button type="button" class="btn btn-danger btn-sm del-pkg-btn" data-id="${pkg.id}">Eliminar</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

document.getElementById('package-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const id = document.getElementById('pkg-id').value;
    const name = document.getElementById('pkg-name').value.trim();
    const uploadedUrl = await uploadImageIfSelected(document.getElementById('pkg-image-file'), 'packages');
    const imageUrl = uploadedUrl || document.getElementById('pkg-image-url').value.trim() || null;
    const regPriceVal = document.getElementById('pkg-regular-price').value;

    const payload = {
      name,
      price: Number(document.getElementById('pkg-price').value),
      regular_price: regPriceVal ? Number(regPriceVal) : null,
      delivery_time: document.getElementById('pkg-delivery').value.trim() || null,
      description: document.getElementById('pkg-desc').value.trim() || null,
      preparation_instructions: document.getElementById('pkg-prep').value.trim() || null,
      image_url: imageUrl,
      is_active: document.getElementById('pkg-active').checked
    };

    let packageId = id;
    if (id) {
      const { error } = await supabase.from('packages').update(payload).eq('id', id);
      if (error) throw error;
    } else {
      payload.slug = slugify(name);
      const { data, error } = await supabase.from('packages').insert(payload).select('id').single();
      if (error) throw error;
      packageId = data.id;
    }

    // Reemplazar estudios incluidos en el paquete
    await supabase.from('package_items').delete().eq('package_id', packageId);
    const selectedIds = [...document.querySelectorAll('input[name="pkg-product"]:checked')].map((cb) => cb.value);

    if (selectedIds.length > 0) {
      const rows = selectedIds.map((pid) => ({ package_id: packageId, product_id: pid, quantity: 1 }));
      const { error: itemsErr } = await supabase.from('package_items').insert(rows);
      if (itemsErr) throw itemsErr;
    }

    showToast('Paquete guardado correctamente.');
    document.getElementById('package-form').reset();
    document.getElementById('pkg-id').value = '';
    document.getElementById('pkg-active').checked = true;
    document.getElementById('pkg-form-title').textContent = 'Nuevo paquete promocional';
    await loadAllDashboardData();
  } catch (err) {
    showToast(err.message || 'Error al guardar paquete.', true);
  }
});

document.getElementById('reset-pkg-btn').addEventListener('click', () => {
  document.getElementById('package-form').reset();
  document.getElementById('pkg-id').value = '';
  document.getElementById('pkg-active').checked = true;
  document.getElementById('pkg-form-title').textContent = 'Nuevo paquete promocional';
});

document.getElementById('admin-packages-tbody').addEventListener('click', async (e) => {
  const editBtn = e.target.closest('.edit-pkg-btn');
  if (editBtn) {
    const pkg = state.packages.find((item) => item.id === editBtn.dataset.id);
    if (!pkg) return;
    document.getElementById('pkg-id').value = pkg.id;
    document.getElementById('pkg-name').value = pkg.name;
    document.getElementById('pkg-price').value = pkg.price;
    document.getElementById('pkg-regular-price').value = pkg.regular_price || '';
    document.getElementById('pkg-delivery').value = pkg.delivery_time || '';
    document.getElementById('pkg-desc').value = pkg.description || '';
    document.getElementById('pkg-prep').value = pkg.preparation_instructions || '';
    document.getElementById('pkg-image-url').value = pkg.image_url || '';
    document.getElementById('pkg-active').checked = Boolean(pkg.is_active);
    document.getElementById('pkg-form-title').textContent = `Editando paquete: ${pkg.name}`;

    const assigned = new Set(
      state.packageItems.filter((pi) => pi.package_id === pkg.id).map((pi) => pi.product_id)
    );
    document.querySelectorAll('input[name="pkg-product"]').forEach((cb) => {
      cb.checked = assigned.has(cb.value);
    });
    return;
  }

  const delBtn = e.target.closest('.del-pkg-btn');
  if (delBtn && confirm('¿Eliminar este paquete?')) {
    const { error } = await supabase.from('packages').delete().eq('id', delBtn.dataset.id);
    if (error) return showToast(error.message, true);
    showToast('Paquete eliminado.');
    await loadAllDashboardData();
  }
});

// ============================================================================
// MÓDULO E: PEDIDOS / SOLICITUDES
// ============================================================================
function renderOrdersModule() {
  const filter = document.getElementById('orders-status-filter').value;
  const tbody = document.getElementById('admin-orders-tbody');
  const statuses = ['Pendiente', 'Contactado', 'Confirmado', 'Atendido', 'Cancelado'];

  const list = filter === 'all' ? state.orders : state.orders.filter((o) => o.status === filter);

  tbody.innerHTML =
    list.length > 0
      ? list
          .map((ord) => {
            const dateStr = new Date(ord.created_at).toLocaleString('es-MX');
            const itemsSummary = (ord.order_items || [])
              .map((it) => `${escapeHTML(it.item_name)} (x${it.quantity}) — ${formatMXN(it.subtotal)}`)
              .join('<br>');

            const options = statuses
              .map((st) => `<option value="${st}" ${ord.status === st ? 'selected' : ''}>${st}</option>`)
              .join('');

            return `
              <tr>
                <td><strong>${escapeHTML(ord.folio)}</strong></td>
                <td>${escapeHTML(dateStr)}</td>
                <td>${itemsSummary || 'Sin detalle'}</td>
                <td><strong>${formatMXN(ord.total_amount)}</strong></td>
                <td>
                  <select class="input-sm order-status-select" data-id="${ord.id}">
                    ${options}
                  </select>
                </td>
              </tr>
            `;
          })
          .join('')
      : '<tr><td colspan="5" class="muted">No hay solicitudes con ese filtro.</td></tr>';
}

document.getElementById('orders-status-filter').addEventListener('change', renderOrdersModule);

document.getElementById('admin-orders-tbody').addEventListener('change', async (e) => {
  const sel = e.target.closest('.order-status-select');
  if (!sel) return;
  const { error } = await supabase
    .from('orders')
    .update({ status: sel.value })
    .eq('id', sel.dataset.id);

  if (error) return showToast(error.message, true);
  showToast(`Estado actualizado a "${sel.value}".`);
  await loadAllDashboardData();
});

// ============================================================================
// MÓDULOS F, G Y H: CONFIGURACIÓN GLOBAL (WHATSAPP, LABORATORIO Y CONTENIDO)
// ============================================================================
function renderSettingsForms() {
  const s = state.settings;
  if (!s) return;

  els.sidebarLabName.textContent = s.lab_name || 'Laboratorio';

  // F. WhatsApp
  document.getElementById('set-wa-number').value = s.whatsapp_number || '';
  document.getElementById('set-wa-intro').value = s.whatsapp_intro_message || '';
  document.getElementById('set-wa-enabled').checked = Boolean(s.whatsapp_enabled);

  // G. Laboratorio
  document.getElementById('set-lab-name').value = s.lab_name || '';
  document.getElementById('set-phone').value = s.phone || '';
  document.getElementById('set-email').value = s.email || '';
  document.getElementById('set-schedule').value = s.schedule || '';
  document.getElementById('set-address').value = s.address || '';
  document.getElementById('set-logo-url').value = s.logo_url || '';
  document.getElementById('set-fb').value = s.facebook_url || '';
  document.getElementById('set-ig').value = s.instagram_url || '';
  document.getElementById('set-maps').value = s.google_maps_embed || '';

  // H. Contenido
  document.getElementById('set-hero-title').value = s.hero_title || '';
  document.getElementById('set-hero-subtitle').value = s.hero_subtitle || '';
  document.getElementById('set-hero-url').value = s.hero_image_url || '';
  document.getElementById('set-about-title').value = s.about_title || '';
  document.getElementById('set-about-text').value = s.about_text || '';
  document.getElementById('set-privacy').value = s.privacy_notice || '';
}

async function saveSettingsPatch(patch, successMsg) {
  const { error } = await supabase.from('settings').update(patch).eq('id', 1);
  if (error) {
    showToast(error.message || 'No se pudieron guardar los cambios.', true);
    return;
  }
  showToast(successMsg);
  await loadAllDashboardData();
}

document.getElementById('whatsapp-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const rawNumber = document.getElementById('set-wa-number').value.replace(/\D/g, '');
  if (rawNumber.length < 10) {
    return showToast('Ingresa un número de WhatsApp válido de al menos 10 dígitos (incluyendo código de país).', true);
  }
  await saveSettingsPatch(
    {
      whatsapp_number: rawNumber,
      whatsapp_intro_message: document.getElementById('set-wa-intro').value.trim(),
      whatsapp_enabled: document.getElementById('set-wa-enabled').checked
    },
    'Configuración de WhatsApp actualizada.'
  );
});

document.getElementById('lab-info-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const uploadedLogo = await uploadImageIfSelected(document.getElementById('set-logo-file'), 'brand');
    const logoUrl = uploadedLogo || document.getElementById('set-logo-url').value.trim();

    await saveSettingsPatch(
      {
        lab_name: document.getElementById('set-lab-name').value.trim(),
        phone: document.getElementById('set-phone').value.trim(),
        email: document.getElementById('set-email').value.trim(),
        schedule: document.getElementById('set-schedule').value.trim(),
        address: document.getElementById('set-address').value.trim(),
        logo_url: logoUrl,
        facebook_url: document.getElementById('set-fb').value.trim(),
        instagram_url: document.getElementById('set-ig').value.trim(),
        google_maps_embed: document.getElementById('set-maps').value.trim()
      },
      'Datos del laboratorio guardados.'
    );
  } catch (err) {
    showToast(err.message || 'Error al subir logotipo.', true);
  }
});

document.getElementById('content-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const uploadedHero = await uploadImageIfSelected(document.getElementById('set-hero-file'), 'hero');
    const heroUrl = uploadedHero || document.getElementById('set-hero-url').value.trim();

    await saveSettingsPatch(
      {
        hero_title: document.getElementById('set-hero-title').value.trim(),
        hero_subtitle: document.getElementById('set-hero-subtitle').value.trim(),
        hero_image_url: heroUrl,
        about_title: document.getElementById('set-about-title').value.trim(),
        about_text: document.getElementById('set-about-text').value.trim(),
        privacy_notice: document.getElementById('set-privacy').value.trim()
      },
      'Contenido visual actualizado.'
    );
  } catch (err) {
    showToast(err.message || 'Error al subir imagen del banner.', true);
  }
});

// ============================================================================
// MÓDULO I: USUARIOS Y PERMISOS
// ============================================================================
function renderUsersModule() {
  const tbody = document.getElementById('admin-users-tbody');
  const isSuper = state.adminProfile?.role === 'superadmin';

  tbody.innerHTML = state.adminUsers
    .map(
      (u) => `
      <tr>
        <td><strong>${escapeHTML(u.full_name)}</strong></td>
        <td>${escapeHTML(u.email)}</td>
        <td>${escapeHTML(u.role)}</td>
        <td><span class="pill ${u.is_active ? 'pill-ok' : 'pill-off'}">${u.is_active ? 'Activo' : 'Suspendido'}</span></td>
        <td>
          ${
            isSuper && u.id !== state.user?.id
              ? `<button type="button" class="btn btn-ghost btn-sm toggle-usr-btn" data-id="${u.id}" data-active="${u.is_active}">
                  ${u.is_active ? 'Suspender' : 'Activar'}
                 </button>`
              : '<span class="muted">—</span>'
          }
        </td>
      </tr>
    `
    )
    .join('');
}

document.getElementById('admin-user-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.adminProfile?.role !== 'superadmin') {
    return showToast('Solo un superadmin puede registrar nuevos administradores.', true);
  }

  const payload = {
    id: document.getElementById('usr-uid').value.trim(),
    full_name: document.getElementById('usr-name').value.trim(),
    email: document.getElementById('usr-email').value.trim(),
    role: document.getElementById('usr-role').value,
    is_active: true
  };

  const { error } = await supabase.from('admin_users').upsert(payload);
  if (error) return showToast(error.message, true);

  showToast('Administrador registrado correctamente.');
  document.getElementById('admin-user-form').reset();
  await loadAllDashboardData();
});

document.getElementById('admin-users-tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('.toggle-usr-btn');
  if (!btn) return;
  const nextActive = btn.dataset.active !== 'true';
  const { error } = await supabase
    .from('admin_users')
    .update({ is_active: nextActive })
    .eq('id', btn.dataset.id);

  if (error) return showToast(error.message, true);
  showToast('Estado del administrador actualizado.');
  await loadAllDashboardData();
});

verifyAdminSession();
