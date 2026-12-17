
import { supabase } from './supabase-client.js';

const STORAGE_KEY = 'lab_clinico_cart_v1';

const state = {
  items: [], // [{ type: 'product'|'package', id, name, price, quantity }]
  catalogMap: new Map(), // key: `${type}:${id}` -> { id, type, name, price }
  submitting: false,
  lastFolio: ''
};

const els = {
  cartCount: document.getElementById('cart-count'),
  cartDrawer: document.getElementById('cart-drawer'),
  cartBody: document.getElementById('cart-items-container'),
  cartTotal: document.getElementById('cart-total'),
  cartFooter: document.querySelector('#cart-drawer .cart-footer')
};

function formatMXN(amount) {
  const num = Number(amount || 0);
  return (
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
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

function saveCart() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
  } catch (err) {
    console.warn('No se pudo guardar el carrito en localStorage:', err);
  }
}

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;

    state.items = parsed
      .filter((x) => x && (x.type === 'product' || x.type === 'package') && x.id && Number(x.quantity) > 0)
      .map((x) => ({
        type: x.type,
        id: String(x.id),
        name: String(x.name || 'Estudio clínico'),
        price: Math.max(0, Number(x.price || 0)),
        quantity: Math.min(50, Math.max(1, Math.floor(Number(x.quantity))))
      }));
  } catch (err) {
    console.warn('No se pudo leer el carrito guardado:', err);
    state.items = [];
  }
}

async function syncCatalogPrices() {
  try {
    const [prodRes, pkgRes] = await Promise.all([
      supabase.from('products').select('id, name, price').eq('is_active', true),
      supabase.from('packages').select('id, name, price').eq('is_active', true)
    ]);

    state.catalogMap.clear();

    if (!prodRes.error && Array.isArray(prodRes.data)) {
      prodRes.data.forEach((p) => {
        state.catalogMap.set(`product:${p.id}`, {
          id: p.id,
          type: 'product',
          name: p.name,
          price: Number(p.price || 0)
        });
      });
    }

    if (!pkgRes.error && Array.isArray(pkgRes.data)) {
      pkgRes.data.forEach((pkg) => {
        state.catalogMap.set(`package:${pkg.id}`, {
          id: pkg.id,
          type: 'package',
          name: pkg.name,
          price: Number(pkg.price || 0)
        });
      });
    }

    // Actualizar nombres y precios visibles si el estudio sigue activo
    let changed = false;
    state.items = state.items.filter((item) => {
      const fresh = state.catalogMap.get(`${item.type}:${item.id}`);
      if (!fresh) {
        changed = true;
        return false;
      }
      if (fresh.name !== item.name || fresh.price !== item.price) {
        item.name = fresh.name;
        item.price = fresh.price;
        changed = true;
      }
      return true;
    });

    if (changed) saveCart();
    renderCart();
  } catch (err) {
    console.error('Error al sincronizar precios del carrito:', err);
  }
}

function getTotalAmount() {
  const cents = state.items.reduce((acc, item) => {
    const unitCents = Math.round(Number(item.price || 0) * 100);
    return acc + unitCents * Number(item.quantity || 0);
  }, 0);
  return cents / 100;
}

function getTotalCount() {
  return state.items.reduce((acc, item) => acc + Number(item.quantity || 0), 0);
}

function updateBadge() {
  if (!els.cartCount) return;
  els.cartCount.textContent = String(getTotalCount());
}

function showCartFeedback(message, isError = false) {
  if (!els.cartBody) return;
  const existing = els.cartBody.querySelector('.cart-feedback');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.className = `cart-feedback ${isError ? 'cart-feedback--error' : 'cart-feedback--ok'}`;
  div.setAttribute('role', 'status');
  div.style.cssText = isError
    ? 'padding:0.7rem 0.85rem;border-radius:8px;margin-bottom:0.85rem;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.88rem;'
    : 'padding:0.7rem 0.85rem;border-radius:8px;margin-bottom:0.85rem;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;font-size:0.88rem;';
  div.textContent = message;
  els.cartBody.prepend(div);
}

function renderFooterActions() {
  if (!els.cartFooter) return;

  let actionsEl = els.cartFooter.querySelector('#cart-actions-box');
  if (!actionsEl) {
    actionsEl = document.createElement('div');
    actionsEl.id = 'cart-actions-box';
    actionsEl.style.cssText = 'display:flex;flex-direction:column;gap:0.55rem;margin-top:0.85rem;';
    els.cartFooter.insertBefore(actionsEl, els.cartFooter.querySelector('.cart-note'));
  }

  const isEmpty = state.items.length === 0;

  actionsEl.innerHTML = `
    <button
      type="button"
      id="checkout-whatsapp-btn"
      class="btn btn-whatsapp"
      ${isEmpty || state.submitting ? 'disabled' : ''}
      style="width:100%;"
    >
      ${state.submitting ? 'Registrando solicitud...' : 'Finalizar solicitud por WhatsApp'}
    </button>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.55rem;">
      <button type="button" id="continue-shopping-btn" class="btn btn-secondary">
        Continuar comprando
      </button>
      <button
        type="button"
        id="clear-cart-btn"
        class="btn btn-ghost"
        ${isEmpty || state.submitting ? 'disabled' : ''}
      >
        Vaciar carrito
      </button>
    </div>
  `;
}

function renderCart() {
  updateBadge();
  renderFooterActions();

  if (els.cartTotal) {
    els.cartTotal.textContent = formatMXN(getTotalAmount());
  }

  if (!els.cartBody) return;

  if (state.items.length === 0) {
    els.cartBody.innerHTML = `
      <p class="state-msg">Tu lista de estudios está vacía.</p>
      <p class="cart-note" style="margin-top:0.35rem;">Agrega uno o más estudios o paquetes para armar tu solicitud.</p>
    `;
    return;
  }

  els.cartBody.innerHTML = state.items
    .map((item, idx) => {
      const subtotal = Math.round(Number(item.price) * 100 * Number(item.quantity)) / 100;
      return `
        <div class="cart-item" data-index="${idx}" style="border:1px solid #d5e3f0;border-radius:10px;padding:0.85rem;margin-bottom:0.75rem;background:#f9fcff;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
            <div>
              <strong style="display:block;font-size:0.95rem;">${escapeHTML(item.name)}</strong>
              <span style="font-size:0.82rem;color:#526b82;">Precio unitario: ${formatMXN(item.price)}</span>
            </div>
            <button
              type="button"
              class="cart-remove-btn icon-btn"
              data-index="${idx}"
              aria-label="Eliminar ${escapeHTML(item.name)}"
              title="Eliminar"
            >✕</button>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:0.7rem;">
            <div style="display:inline-flex;align-items:center;gap:0.45rem;">
              <button type="button" class="cart-qty-dec icon-btn" data-index="${idx}" aria-label="Disminuir cantidad">−</button>
              <span style="min-width:24px;text-align:center;font-weight:600;">${item.quantity}</span>
              <button type="button" class="cart-qty-inc icon-btn" data-index="${idx}" aria-label="Aumentar cantidad">+</button>
            </div>
            <strong style="color:#09417a;font-size:0.95rem;">${formatMXN(subtotal)}</strong>
          </div>
        </div>
      `;
    })
    .join('');
}

async function addItem(type, id) {
  let entry = state.catalogMap.get(`${type}:${id}`);

  if (!entry) {
    await syncCatalogPrices();
    entry = state.catalogMap.get(`${type}:${id}`);
  }

  if (!entry) {
    showCartFeedback('El estudio seleccionado no está disponible en este momento.', true);
    return;
  }

  const existing = state.items.find((i) => i.type === entry.type && i.id === entry.id);
  if (existing) {
    if (existing.quantity < 50) {
      existing.quantity += 1;
    }
  } else {
    state.items.push({
      type: entry.type,
      id: entry.id,
      name: entry.name,
      price: entry.price,
      quantity: 1
    });
  }

  saveCart();
  renderCart();
  showCartFeedback(`Se agregó "${entry.name}" a tu solicitud.`);
}

function changeQuantity(index, delta) {
  const item = state.items[index];
  if (!item) return;

  const nextQty = item.quantity + delta;
  if (nextQty <= 0) {
    state.items.splice(index, 1);
  } else {
    item.quantity = Math.min(50, nextQty);
  }

  saveCart();
  renderCart();
}

function removeItem(index) {
  if (index < 0 || index >= state.items.length) return;
  state.items.splice(index, 1);
  saveCart();
  renderCart();
}

function clearCart() {
  state.items = [];
  saveCart();
  renderCart();
}

function buildWhatsAppMessage(orderData) {
  const intro =
    (orderData.whatsapp_intro_message && String(orderData.whatsapp_intro_message).trim()) ||
    'Hola, deseo solicitar información sobre los siguientes estudios clínicos:';

  const items = Array.isArray(orderData.items) ? orderData.items : [];
  const lines = items.map((it, i) => {
    const qty = Number(it.quantity || 1);
    const unit = formatMXN(it.unit_price);
    const sub = formatMXN(it.subtotal);
    const qtyLabel = qty > 1 ? ` (x${qty})` : '';
    return `${i + 1}. ${it.name}${qtyLabel} — ${unit} c/u | Subtotal: ${sub}`;
  });

  const totalText = formatMXN(orderData.total_amount);

  return [
    intro,
    `Folio de solicitud: ${orderData.folio}`,
    '',
    ...lines,
    '',
    `Total aproximado: ${totalText}`,
    'Me gustaría conocer la disponibilidad, horarios y requisitos de preparación.',
    'Gracias.'
  ].join('\n');
}

async function handleWhatsAppCheckout() {
  if (state.submitting || state.items.length === 0) return;

  state.submitting = true;
  renderFooterActions();

  try {
    const payload = state.items.map((item) => ({
      type: item.type,
      id: item.id,
      quantity: item.quantity
    }));

    const { data, error } = await supabase.rpc('create_order_secure', {
      p_items: payload
    });

    if (error) throw error;
    if (!data || !data.folio) {
      throw new Error('No se recibió el folio de confirmación del servidor.');
    }

    state.lastFolio = data.folio;
    const digits = String(data.whatsapp_number || '').replace(/\D/g, '');
    const waEnabled = Boolean(data.whatsapp_enabled);

    const message = buildWhatsAppMessage(data);
    const waUrl = digits.length >= 10 ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : '';

    // Vaciar carrito tras registrar la solicitud en Supabase
    clearCart();

    if (waEnabled && waUrl) {
      showCartFeedback(`Solicitud ${data.folio} registrada. Abriendo WhatsApp...`);
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } else {
      showCartFeedback(
        `Solicitud ${data.folio} registrada correctamente. El envío directo por WhatsApp no está configurado o está desactivado en este momento.`,
        true
      );
    }
  } catch (err) {
    console.error('Error al registrar solicitud:', err);
    showCartFeedback(
      err?.message || 'No se pudo registrar la solicitud. Intenta nuevamente en unos instantes.',
      true
    );
  } finally {
    state.submitting = false;
    renderFooterActions();
  }
}

function bindCartEvents() {
  document.addEventListener('lab:add-to-cart', (e) => {
    const { type, id } = e.detail || {};
    if (!type || !id) return;
    addItem(type, id);
  });

  if (els.cartBody) {
    els.cartBody.addEventListener('click', (e) => {
      const decBtn = e.target.closest('.cart-qty-dec');
      if (decBtn) {
        changeQuantity(Number(decBtn.dataset.index), -1);
        return;
      }

      const incBtn = e.target.closest('.cart-qty-inc');
      if (incBtn) {
        changeQuantity(Number(incBtn.dataset.index), 1);
        return;
      }

      const remBtn = e.target.closest('.cart-remove-btn');
      if (remBtn) {
        removeItem(Number(remBtn.dataset.index));
      }
    });
  }

  if (els.cartFooter) {
    els.cartFooter.addEventListener('click', (e) => {
      if (e.target.closest('#checkout-whatsapp-btn')) {
        handleWhatsAppCheckout();
      } else if (e.target.closest('#clear-cart-btn')) {
        clearCart();
      } else if (e.target.closest('#continue-shopping-btn') && els.cartDrawer) {
        els.cartDrawer.classList.add('hidden');
      }
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      loadCart();
      renderCart();
    }
  });
}

loadCart();
renderCart();
bindCartEvents();
syncCatalogPrices();
