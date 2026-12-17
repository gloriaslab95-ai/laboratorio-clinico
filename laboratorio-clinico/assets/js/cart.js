import { supabase } from './supabase-client.js';

const STORAGE_KEY = 'gloriaslab_cart_v1';
let cart = [];

const els = {
  cartCount: document.getElementById('cart-count'),
  cartItemsContainer: document.getElementById('cart-items-container'),
  cartTotal: document.getElementById('cart-total'),
  confettiCanvas: document.getElementById('confetti-canvas')
};

function formatMXN(amount) {
  return (
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(Number(amount || 0)) + ' MXN'
  );
}

/* =========================================================
   ANIMACIÓN DE SERPENTINAS Y CONFETI AL ENVIAR POR WHATSAPP
   ========================================================= */
function launchSerpentinasCelebration() {
  const canvas = els.confettiCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#0f3d3e', '#d4b075', '#16803c', '#e11d48', '#2563eb', '#f59e0b'];
  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.4,
    w: 7 + Math.random() * 8,
    h: 14 + Math.random() * 14,
    color: colors[Math.floor(Math.random() * colors.length)],
    vx: -2.5 + Math.random() * 5,
    vy: 3.5 + Math.random() * 4.5,
    angle: Math.random() * Math.PI * 2,
    spin: -0.12 + Math.random() * 0.24,
    wave: Math.random() * 6
  }));

  let frame = 0;
  const maxFrames = 190;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.x += p.vx + Math.sin(frame * 0.08 + p.wave) * 1.4;
      p.y += p.vy;
      p.angle += p.spin;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });

    frame++;
    if (frame < maxFrames) {
      requestAnimationFrame(draw);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  requestAnimationFrame(draw);
}

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cart = raw ? JSON.parse(raw) : [];
  } catch {
    cart = [];
  }
}

function saveCart() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
}

function resolveCatalogItem(type, id) {
  const catalog = window.__GLORIASLAB_CATALOG__ || { products: [], packages: [] };
  if (type === 'package') {
    return catalog.packages.find((p) => p.id === id);
  }
  return catalog.products.find((p) => p.id === id);
}

function addItem(type, id) {
  const item = resolveCatalogItem(type, id);
  if (!item) return;

  const existing = cart.find((c) => c.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: item.id,
      type,
      name: item.name,
      price: Number(item.price || 0),
      qty: 1
    });
  }
  saveCart();
  renderCart();
}

function updateQty(id, delta) {
  const idx = cart.findIndex((c) => c.id === id);
  if (idx === -1) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) {
    cart.splice(idx, 1);
  }
  saveCart();
  renderCart();
}

function renderCart() {
  const totalCount = cart.reduce((acc, item) => acc + item.qty, 0);
  const totalAmount = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  els.cartCount.textContent = String(totalCount);
  els.cartTotal.textContent = formatMXN(totalAmount);

  if (cart.length === 0) {
    els.cartItemsContainer.innerHTML = '<p class="state-msg">Tu lista de estudios está vacía.</p>';
    return;
  }

  const itemsHtml = cart
    .map(
      (item) => `
      <div class="cart-item">
        <div class="cart-item-top">
          <strong>${item.name}</strong>
          <span>${formatMXN(item.price * item.qty)}</span>
        </div>
        <div class="cart-qty-controls">
          <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="-1">−</button>
          <span>${item.qty}</span>
          <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="1">+</button>
        </div>
      </div>
    `
    )
    .join('');

  els.cartItemsContainer.innerHTML = `
    ${itemsHtml}
    <form id="checkout-whatsapp-form" style="margin-top: 1.25rem; display: grid; gap: 0.75rem;">
      <input
        type="text"
        id="patient-name"
        placeholder="Tu nombre completo *"
        required
        style="padding: 0.65rem 0.85rem; border-radius: 8px; border: 1px solid var(--border-strong); background: var(--bg); color: var(--text);"
      />
      <input
        type="tel"
        id="patient-phone"
        placeholder="Tu teléfono (opcional)"
        style="padding: 0.65rem 0.85rem; border-radius: 8px; border: 1px solid var(--border-strong); background: var(--bg); color: var(--text);"
      />
      <textarea
        id="patient-notes"
        rows="2"
        placeholder="Notas o fecha preferida (opcional)"
        style="padding: 0.65rem 0.85rem; border-radius: 8px; border: 1px solid var(--border-strong); background: var(--bg); color: var(--text);"
      ></textarea>
      <button type="submit" class="btn btn-whatsapp" style="width: 100%; margin-top: 0.25rem;">
        Finalizar solicitud por WhatsApp
      </button>
    </form>
  `;
}

async function handleCheckout(e) {
  e.preventDefault();
  if (cart.length === 0) return;

  const patientName = document.getElementById('patient-name').value.trim();
  const patientPhone = document.getElementById('patient-phone').value.trim();
  const patientNotes = document.getElementById('patient-notes').value.trim();
  const totalAmount = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  const folio = `GL-${Date.now().toString().slice(-6)}`;

  // Guardar pedido en Supabase si los IDs son UUID reales
  try {
    const { data: orderData } = await supabase
      .from('orders')
      .insert({
        folio,
        customer_name: patientName,
        customer_phone: patientPhone || null,
        notes: patientNotes || null,
        total_amount: totalAmount,
        status: 'pendiente'
      })
      .select('id')
      .single();

    if (orderData?.id) {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const validRows = cart
        .filter((c) => uuidRegex.test(c.id))
        .map((c) => ({
          order_id: orderData.id,
          product_id: c.type === 'product' ? c.id : null,
          package_id: c.type === 'package' ? c.id : null,
          item_name: c.name,
          quantity: c.qty,
          unit_price: c.price,
          subtotal: c.price * c.qty
        }));

      if (validRows.length > 0) {
        await supabase.from('order_items').insert(validRows);
      }
    }
  } catch (err) {
    console.warn('Pedido enviado directo a WhatsApp:', err);
  }

  // Disparar animación de serpentinas de celebración
  launchSerpentinasCelebration();

  const settings = window.__GLORIASLAB_CATALOG__?.settings;
  const rawWa = settings?.whatsapp_number || '522949427536';
  const digits = rawWa.replace(/\D/g, '') || '522949427536';

  const lines = [
    `Hola *GloriasLab*, solicito cotización y atención para los siguientes estudios:`,
    `*Folio:* ${folio}`,
    `*Paciente:* ${patientName}`,
    patientPhone ? `*Teléfono:* ${patientPhone}` : null,
    ``,
    `*Estudios solicitados:*`,
    ...cart.map((c) => `• ${c.qty}x ${c.name} — ${formatMXN(c.price * c.qty)}`),
    ``,
    `*Total estimado:* ${formatMXN(totalAmount)}`,
    patientNotes ? `*Notas:* ${patientNotes}` : null
  ].filter(Boolean);

  const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;

  cart = [];
  saveCart();
  renderCart();

  setTimeout(() => {
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }, 450);
}

document.addEventListener('lab:add-to-cart', (e) => {
  addItem(e.detail.type, e.detail.id);
});

els.cartItemsContainer.addEventListener('click', (e) => {
  const btn = e.target.closest('.qty-btn');
  if (!btn) return;
  updateQty(btn.dataset.qtyId, Number(btn.dataset.delta));
});

els.cartItemsContainer.addEventListener('submit', (e) => {
  if (e.target.id === 'checkout-whatsapp-form') {
    handleCheckout(e);
  }
});

loadCart();
renderCart();
