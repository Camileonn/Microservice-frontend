// Base URL para consumir a través del API Gateway
const API_BASE = 'http://localhost:8080';

// Estado global de la aplicación para el creador de orden
let orderItems = []; 
let availableProducts = [];
let globalOrders = [];
let globalEnvios = [];
let globalRetriesCount = 0;
let activePaymentOrderId = null;
let activePaymentOrderTotal = 0;

function updateDashboardStats() {
  const productsVal = document.getElementById('stat-total-products');
  const ordersVal = document.getElementById('stat-total-orders');
  const enviosVal = document.getElementById('stat-total-envios');
  const retriesVal = document.getElementById('stat-total-retries');

  if (productsVal) productsVal.innerText = availableProducts.length;
  if (ordersVal) ordersVal.innerText = globalOrders.length;
  if (enviosVal) enviosVal.innerText = globalEnvios.length;
  if (retriesVal) retriesVal.innerText = globalRetriesCount;
}

// Sistema de Notificaciones (Toasts)
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'ℹ️';
  if (type === 'success') icon = '✅';
  if (type === 'error') icon = '❌';
  
  toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.classList.add('fadeOut');
    setTimeout(() => {
      toast.remove();
    }, 400);
  }, 4000);
}

// ==========================================
// CARGA E INICIALIZACIÓN DE PESTAÑAS
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  setupEventListeners();
  
  // Carga inicial
  fetchProducts();
  fetchOrders();
  fetchEnvios();
});

function setupTabs() {
  const tabButtons = document.querySelectorAll('.nav-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const targetTab = button.getAttribute('data-tab');

      tabButtons.forEach(btn => btn.classList.remove('active'));
      tabContents.forEach(content => content.classList.remove('active'));

      button.classList.add('active');
      document.getElementById(targetTab).classList.add('active');

      // Refrescar datos según la pestaña activa
      if (targetTab === 'productos-tab') fetchProducts();
      if (targetTab === 'ordenes-tab') fetchOrders();
      if (targetTab === 'envios-tab') fetchEnvios();
    });
  });
}

function setupEventListeners() {
  // --- PRODUCTOS MODAL ---
  const modalProd = document.getElementById('modal-product');
  document.getElementById('btn-open-create-product').addEventListener('click', () => {
    document.getElementById('form-create-product').reset();
    document.getElementById('prod-name').classList.remove('input-invalid', 'input-valid');
    document.getElementById('prod-price').classList.remove('input-invalid', 'input-valid');
    document.getElementById('prod-stock').classList.remove('input-invalid', 'input-valid');
    document.getElementById('err-prod-stock').style.display = 'none';
    modalProd.style.display = 'block';
  });
  
  const closeModalProd = () => { modalProd.style.display = 'none'; };
  document.getElementById('close-modal-product').addEventListener('click', closeModalProd);
  document.getElementById('btn-cancel-product').addEventListener('click', closeModalProd);
  
  document.getElementById('form-create-product').addEventListener('submit', handleCreateProduct);

  // --- ORDENES MODAL ---
  const modalOrd = document.getElementById('modal-order');
  document.getElementById('btn-open-create-order').addEventListener('click', () => {
    document.getElementById('form-create-order').reset();
    document.getElementById('ord-user').classList.remove('input-invalid', 'input-valid');
    document.getElementById('ord-qty-product').classList.remove('input-invalid', 'input-valid');
    document.getElementById('err-ord-qty').style.display = 'none';
    orderItems = [];
    renderOrderBuilderItems();
    populateProductSelect();
    modalOrd.style.display = 'block';
  });
  
  const closeModalOrd = () => { modalOrd.style.display = 'none'; };
  document.getElementById('close-modal-order').addEventListener('click', closeModalOrd);
  document.getElementById('btn-cancel-order').addEventListener('click', closeModalOrd);
  
  document.getElementById('btn-add-product-to-order').addEventListener('click', handleAddProductToOrderBuilder);
  document.getElementById('form-create-order').addEventListener('submit', handleCreateOrder);

  // --- PAGOS MODAL ---
  const modalPay = document.getElementById('modal-payment');
  document.getElementById('close-modal-payment').addEventListener('click', () => { modalPay.style.display = 'none'; });
  document.getElementById('form-register-payment').addEventListener('submit', handleRegisterPayment);

  // --- ENVÍOS ACTUALIZACIÓN ---
  document.getElementById('btn-refresh-envios').addEventListener('click', fetchEnvios);

  // --- FORMULARIOS DE SIMULACIÓN KAFKA ---
  document.getElementById('form-sim-product').addEventListener('submit', (e) => handleSimulation(e, 'product'));
  document.getElementById('form-sim-payment').addEventListener('submit', (e) => handleSimulation(e, 'payment'));
  document.getElementById('form-sim-order').addEventListener('submit', (e) => handleSimulation(e, 'order'));

  // Cerrar modals al hacer click fuera del contenido
  window.addEventListener('click', (e) => {
    if (e.target === modalProd) closeModalProd();
    if (e.target === modalOrd) closeModalOrd();
    if (e.target === modalPay) modalPay.style.display = 'none';
  });
}

// ==========================================
// FLUJO: PRODUCTOS
// ==========================================
async function fetchProducts() {
  try {
    const response = await fetch(`${API_BASE}/productos`);
    if (!response.ok) throw new Error('Error al consultar productos');
    
    availableProducts = await response.json();
    renderProductsTable(availableProducts);
    updateDashboardStats();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderProductsTable(products) {
  const tbody = document.getElementById('tbody-productos');
  tbody.innerHTML = '';
  
  if (products.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="empty-state-cell">
          <div class="empty-state-container">
            <span class="empty-state-icon">📦</span>
            <span class="empty-state-text">No hay productos registrados</span>
            <button class="btn btn-outline-primary" style="padding: 6px 12px; font-size: 11px;" onclick="document.getElementById('btn-open-create-product').click()">Agregar Producto</button>
          </div>
        </td>
      </tr>
    `;
    return;
  }
  
  products.forEach(p => {
    const tr = document.createElement('tr');
    
    let metaTags = '';
    if (p.category) metaTags += `<span class="badge badge-category">${p.category}</span> `;
    if (p.brand) metaTags += `<span class="badge badge-brand">${p.brand}</span>`;
    
    tr.innerHTML = `
      <td>
        <div class="product-name-cell">
          <strong class="product-title">${p.name || 'Sin Nombre'}</strong>
          <span class="product-desc">${p.description || 'Sin descripción'}</span>
          <div class="product-meta-tags">${metaTags}</div>
        </div>
      </td>
      <td>
        <span class="badge ${p.quantity > 0 ? 'badge-success' : 'badge-danger'}">
          ${p.quantity !== undefined ? p.quantity : 0} uds
        </span>
      </td>
      <td><span class="product-price">$${p.price ? p.price.toFixed(2) : '0.00'}</span></td>
      <td>
        <button class="btn btn-outline-danger" onclick="handleDeleteProduct('${p.id}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 4px; vertical-align: middle;"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// Definir handleDeleteProduct globalmente para que onclick lo invoque
window.handleDeleteProduct = async function(id) {
  if (!confirm('¿Está seguro de eliminar este producto?')) return;
  
  try {
    const response = await fetch(`${API_BASE}/productos/${id}`, { method: 'DELETE' });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Error al eliminar el producto');
    }
    
    showToast(data.message || 'Producto eliminado correctamente', 'success');
    fetchProducts();
  } catch (error) {
    showToast(error.message, 'error');
  }
};

async function handleCreateProduct(e) {
  e.preventDefault();
  
  const nameInput = document.getElementById('prod-name');
  const priceInput = document.getElementById('prod-price');
  const stockInput = document.getElementById('prod-stock');

  const name = nameInput.value.trim();
  const description = document.getElementById('prod-description').value.trim();
  const price = parseFloat(priceInput.value);
  const stock = parseInt(stockInput.value);
  const category = document.getElementById('prod-category').value;
  const brand = document.getElementById('prod-brand').value;
  
  let valid = true;

  // Validar nombre
  if (!name) {
    nameInput.classList.add('input-invalid');
    valid = false;
  } else {
    nameInput.classList.remove('input-invalid');
    nameInput.classList.add('input-valid');
  }

  // Validar precio
  if (isNaN(price) || price <= 0) {
    priceInput.classList.add('input-invalid');
    valid = false;
  } else {
    priceInput.classList.remove('input-invalid');
    priceInput.classList.add('input-valid');
  }

  // VALIDACIÓN FRONTEND: Stock debe ser mayor que cero
  if (isNaN(stock) || stock <= 0) {
    stockInput.classList.add('input-invalid');
    document.getElementById('err-prod-stock').style.display = 'block';
    valid = false;
  } else {
    stockInput.classList.remove('input-invalid');
    stockInput.classList.add('input-valid');
    document.getElementById('err-prod-stock').style.display = 'none';
  }

  if (!valid) {
    showToast('Por favor, verifique los campos del formulario.', 'error');
    return;
  }

  const newProduct = {
    name,
    description,
    price,
    quantity: stock,
    category,
    brand,
    status: 'ACTIVE'
  };

  try {
    const response = await fetch(`${API_BASE}/productos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newProduct)
    });
    
    if (response.status === 201) {
      showToast('Producto creado con éxito', 'success');
      document.getElementById('modal-product').style.display = 'none';
      fetchProducts();
    } else {
      const errText = await response.text();
      throw new Error(errText || 'Error al guardar el producto');
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ==========================================
// FLUJO: ÓRDENES
// ==========================================
async function fetchOrders() {
  try {
    const response = await fetch(`${API_BASE}/ordenes`);
    if (!response.ok) throw new Error('Error al consultar órdenes');
    
    globalOrders = await response.json();
    renderOrdersTable(globalOrders);
    updateDashboardStats();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderOrdersTable(orders) {
  const tbody = document.getElementById('tbody-ordenes');
  tbody.innerHTML = '';
  
  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state-cell">
          <div class="empty-state-container">
            <span class="empty-state-icon">🛒</span>
            <span class="empty-state-text">No hay órdenes registradas</span>
            <button class="btn btn-outline-primary" style="padding: 6px 12px; font-size: 11px;" onclick="document.getElementById('btn-open-create-order').click()">Crear Orden</button>
          </div>
        </td>
      </tr>
    `;
    return;
  }
  
  orders.forEach(o => {
    // Agrupar los productos por ID para mostrarlos contados
    const counts = {};
    if (o.productosIds) {
      o.productosIds.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
    }
    
    const prodDetailsHTML = Object.entries(counts).map(([id, qty]) => {
      // Buscar el nombre del producto en la caché local si está cargada
      const match = availableProducts.find(p => p.id === id);
      const name = match ? match.name : id;
      return `<div style="font-size: 12px; margin-bottom: 2px;">• ${name} <span style="color:var(--text-muted)">(${qty} ud)</span></div>`;
    }).join('') || '<span style="color:var(--text-muted)">Sin productos</span>';

    // Determinar clase de badge del estado
    let badgeClass = 'badge-primary';
    if (o.status === 'PAID') badgeClass = 'badge-success';
    if (o.status === 'CREATED') badgeClass = 'badge-primary';
    if (o.status === 'INVENTORY_CONFIRMED') badgeClass = 'badge-warning';
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span style="font-family: monospace; font-size:12px;">#${o.id.substring(0, 8)}...</span></td>
      <td><strong>${o.usuarioId || 'Anónimo'}</strong></td>
      <td>${prodDetailsHTML}</td>
      <td><strong>$${o.total ? o.total.toFixed(2) : '0.00'}</strong></td>
      <td>
        <select class="status-select" onchange="handleManualStatusChange('${o.id}', this.value)" style="padding: 4px 8px; font-size:12px; border-radius:var(--border-radius-sm); font-weight:600; width:auto; height:auto; margin:0;">
          <option value="CREATED" ${o.status === 'CREATED' ? 'selected' : ''}>CREATED</option>
          <option value="INVENTORY_CONFIRMED" ${o.status === 'INVENTORY_CONFIRMED' ? 'selected' : ''}>INVENTORY_CONFIRMED</option>
          <option value="PAID" ${o.status === 'PAID' ? 'selected' : ''}>PAID</option>
        </select>
      </td>
      <td>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-outline-primary" style="padding: 6px 12px; font-size:12px;" onclick="openPaymentModal('${o.id}', ${o.total})">Pagos</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

window.handleManualStatusChange = async function(orderId, newStatus) {
  try {
    const response = await fetch(`${API_BASE}/ordenes/${orderId}/status?status=${newStatus}`, {
      method: 'PUT'
    });
    
    if (!response.ok) throw new Error('Error al actualizar el estado de la orden');
    
    showToast(`Estado de orden actualizado a ${newStatus}`, 'success');
    fetchOrders();
    setTimeout(fetchEnvios, 1000); // Dar un segundo a Kafka para propagar y crear envíos
  } catch (error) {
    showToast(error.message, 'error');
  }
};

// --- Creador de Orden Dinámico ---
function populateProductSelect() {
  const select = document.getElementById('ord-select-product');
  select.innerHTML = '';
  
  if (availableProducts.length === 0) {
    select.innerHTML = `<option value="">No hay productos disponibles</option>`;
    return;
  }
  
  availableProducts.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.dataset.price = p.price || 0;
    opt.dataset.name = p.name;
    opt.dataset.stock = p.quantity !== undefined ? p.quantity : 0;
    opt.innerHTML = `${p.name} ($${p.price.toFixed(2)} - Stock: ${p.quantity})`;
    select.appendChild(opt);
  });
}

function handleAddProductToOrderBuilder() {
  const select = document.getElementById('ord-select-product');
  const qtyInput = document.getElementById('ord-qty-product');
  const qty = parseInt(qtyInput.value);
  
  // VALIDACIÓN FRONTEND: Cantidad mayor a cero
  if (qty <= 0 || isNaN(qty)) {
    document.getElementById('err-ord-qty').style.display = 'block';
    qtyInput.classList.add('input-invalid');
    return;
  }
  document.getElementById('err-ord-qty').style.display = 'none';
  qtyInput.classList.remove('input-invalid');

  const selectedOpt = select.options[select.selectedIndex];
  if (!selectedOpt || !selectedOpt.value) return;

  const productId = selectedOpt.value;
  const name = selectedOpt.dataset.name;
  const price = parseFloat(selectedOpt.dataset.price);
  const stock = parseInt(selectedOpt.dataset.stock);

  // Validar si el producto ya fue agregado al constructor
  const existing = orderItems.find(item => item.id === productId);
  const currentAddedQty = existing ? existing.qty : 0;
  
  if (currentAddedQty + qty > stock) {
    showToast(`No puedes agregar más de la cantidad disponible en stock (${stock} uds)`, 'error');
    qtyInput.classList.add('input-invalid');
    return;
  }
  qtyInput.classList.remove('input-invalid');
  qtyInput.classList.add('input-valid');

  if (existing) {
    existing.qty += qty;
  } else {
    orderItems.push({ id: productId, name, price, qty });
  }

  qtyInput.value = 1;
  renderOrderBuilderItems();
}

function renderOrderBuilderItems() {
  const tbody = document.getElementById('tbody-order-items');
  const noItemsText = document.getElementById('no-items-text');
  const submitBtn = document.getElementById('btn-submit-order');
  
  tbody.innerHTML = '';
  
  if (orderItems.length === 0) {
    noItemsText.style.display = 'block';
    submitBtn.disabled = true;
    document.getElementById('order-total-price').innerText = '$0.00';
    return;
  }
  
  noItemsText.style.display = 'none';
  submitBtn.disabled = false;
  
  let grandTotal = 0;
  
  orderItems.forEach((item, index) => {
    const subtotal = item.price * item.qty;
    grandTotal += subtotal;
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${item.name}</strong></td>
      <td>$${item.price.toFixed(2)}</td>
      <td>${item.qty}</td>
      <td>$${subtotal.toFixed(2)}</td>
      <td>
        <button type="button" class="btn btn-outline-danger" style="padding: 2px 8px; font-size:11px;" onclick="removeProductFromOrderBuilder(${index})">Quitar</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  document.getElementById('order-total-price').innerText = `$${grandTotal.toFixed(2)}`;
}

window.removeProductFromOrderBuilder = function(index) {
  orderItems.splice(index, 1);
  renderOrderBuilderItems();
};

async function handleCreateOrder(e) {
  e.preventDefault();
  
  const usuarioId = document.getElementById('ord-user').value;
  
  // Transformar items agrupados en una lista plana de productosIds (1 ID por unidad solicitada)
  const productosIds = [];
  let totalCalculado = 0;
  
  orderItems.forEach(item => {
    totalCalculado += item.price * item.qty;
    for (let i = 0; i < item.qty; i++) {
      productosIds.push(item.id);
    }
  });

  const newOrder = {
    usuarioId,
    productosIds,
    total: totalCalculado
  };

  try {
    const response = await fetch(`${API_BASE}/ordenes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newOrder)
    });
    
    if (response.status === 201) {
      showToast('Orden creada con éxito', 'success');
      document.getElementById('modal-order').style.display = 'none';
      
      // Refrescar datos
      fetchOrders();
      fetchProducts();
    } else {
      const errText = await response.text();
      throw new Error(errText || 'Error al procesar la orden en el backend');
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ==========================================
// FLUJO: PAGOS
// ==========================================
window.openPaymentModal = async function(orderId, total) {
  activePaymentOrderId = orderId;
  activePaymentOrderTotal = total;
  
  document.getElementById('pay-modal-order-id').innerText = orderId.substring(0, 8) + '...';
  document.getElementById('pay-modal-order-total').innerText = `$${total.toFixed(2)}`;
  document.getElementById('pay-amount').value = '';
  
  await fetchPaymentsForOrder(orderId);
  document.getElementById('modal-payment').style.display = 'block';
};

async function fetchPaymentsForOrder(orderId) {
  try {
    const response = await fetch(`${API_BASE}/pagos/orden/${orderId}`);
    if (!response.ok) throw new Error('Error consultando historial de pagos');
    
    const payments = await response.json();
    
    // Calcular faltante acumulado y progreso
    const sumaPagado = payments.reduce((acc, p) => acc + (p.monto || 0), 0);
    const faltante = Math.max(0, activePaymentOrderTotal - sumaPagado);
    
    document.getElementById('pay-modal-order-remaining').innerText = `$${faltante.toFixed(2)}`;
    
    // Auto-completar input de pago
    const payInput = document.getElementById('pay-amount');
    payInput.value = faltante > 0 ? faltante.toFixed(2) : '';
    payInput.max = faltante.toFixed(2);
    
    // Dibujar progreso
    const percent = Math.min(100, Math.round((sumaPagado / activePaymentOrderTotal) * 100));
    document.getElementById('payment-progress-percent').innerText = `${percent}%`;
    document.getElementById('payment-progress-fill').style.width = `${percent}%`;

    // Toggle forms
    if (faltante <= 0) {
      document.getElementById('form-register-payment').style.display = 'none';
      document.getElementById('payment-action-title').style.display = 'none';
      document.getElementById('payment-paid-success').style.display = 'block';
    } else {
      document.getElementById('form-register-payment').style.display = 'block';
      document.getElementById('payment-action-title').style.display = 'block';
      document.getElementById('payment-paid-success').style.display = 'none';
    }
    
    // Renderizar la tabla de historial
    const tbody = document.getElementById('tbody-payment-history');
    tbody.innerHTML = '';
    
    if (payments.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No hay pagos registrados para esta orden</td></tr>`;
      return;
    }
    
    payments.forEach(p => {
      const tr = document.createElement('tr');
      let badgeClass = 'badge-warning';
      if (p.status === 'PROCESADO') badgeClass = 'badge-success';
      if (p.status === 'REEMBOLSADO') badgeClass = 'badge-danger';
      
      tr.innerHTML = `
        <td><span style="font-family: monospace; font-size:11px;">#${p.id ? p.id.substring(0, 8) : 'N/A'}</span></td>
        <td>$${p.monto ? p.monto.toFixed(2) : '0.00'}</td>
        <td><span class="badge ${badgeClass}">${p.status}</span></td>
        <td>$${p.faltante !== undefined ? p.faltante.toFixed(2) : '0.00'}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function handleRegisterPayment(e) {
  e.preventDefault();
  
  const monto = parseFloat(document.getElementById('pay-amount').value);
  if (isNaN(monto) || monto <= 0) {
    showToast('El monto de pago debe ser mayor a cero', 'error');
    return;
  }

  const paymentData = {
    ordenId: activePaymentOrderId,
    monto: monto
  };

  try {
    const response = await fetch(`${API_BASE}/pagos/procesar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(paymentData)
    });
    
    if (response.status === 201) {
      const data = await response.json();
      
      if (data.pago && data.pago.status === 'PARCIAL') {
        showToast(`Pago parcial registrado con éxito. Restante: $${data.pago.faltante.toFixed(2)}`, 'info');
      } else {
        showToast('Pago completado con éxito. Orden pagada.', 'success');
      }
      
      // Refrescar listas
      await fetchPaymentsForOrder(activePaymentOrderId);
      fetchOrders();
      setTimeout(fetchEnvios, 1000); // Dar un segundo a Kafka para propagar y crear envíos
    } else {
      const errText = await response.text();
      throw new Error(errText || 'Error procesando el pago en el servidor');
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ==========================================
// FLUJO: ENVÍOS (POSTGRESQL)
// ==========================================
async function fetchEnvios() {
  try {
    const response = await fetch(`${API_BASE}/envios`);
    if (!response.ok) throw new Error('Error al consultar envíos desde Postgres');
    
    globalEnvios = await response.json();
    renderEnviosTable(globalEnvios);
    updateDashboardStats();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderEnviosTable(envios) {
  const tbody = document.getElementById('tbody-envios');
  tbody.innerHTML = '';
  
  if (envios.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="3" class="empty-state-cell">
          <div class="empty-state-container">
            <span class="empty-state-icon">🚚</span>
            <span class="empty-state-text">No hay envíos registrados en PostgreSQL</span>
            <button class="btn btn-outline-primary btn-sm" style="padding: 6px 12px; font-size: 11px;" id="btn-refresh-envios-empty">Actualizar Lista</button>
          </div>
        </td>
      </tr>
    `;
    setTimeout(() => {
      const btn = document.getElementById('btn-refresh-envios-empty');
      if (btn) btn.onclick = fetchEnvios;
    }, 0);
    return;
  }
  
  envios.forEach(e => {
    const tr = document.createElement('tr');
    let badgeClass = 'badge-warning'; // "En proceso"
    if (e.estatus === 'Enviada') badgeClass = 'badge-success';
    if (e.estatus === 'Cancelada') badgeClass = 'badge-danger';
    
    tr.innerHTML = `
      <td><span style="font-family: monospace; font-size:12px;">#${e.id}</span></td>
      <td><span style="font-family: monospace; font-size:12px;">#${e.ordenId}</span></td>
      <td><span class="badge ${badgeClass}">${e.estatus}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

// ==========================================
// FLUJO: SIMULACIONES KAFKA (REINTENTOS)
// ==========================================
async function handleSimulation(e, type) {
  e.preventDefault();
  
  let url = '';
  let payload = {};
  
  if (type === 'product') {
    url = `${API_BASE}/api/simulate/failed-product`;
    payload = {
      id: document.getElementById('sim-prod-id').value,
      name: document.getElementById('sim-prod-name').value,
      error: document.getElementById('sim-prod-error').value
    };
  } else if (type === 'payment') {
    url = `${API_BASE}/api/simulate/failed-payment`;
    payload = {
      ordenId: document.getElementById('sim-pay-order').value,
      monto: parseFloat(document.getElementById('sim-pay-amount').value),
      error: document.getElementById('sim-pay-error').value
    };
  } else if (type === 'order') {
    url = `${API_BASE}/api/simulate/failed-order`;
    payload = {
      usuarioId: document.getElementById('sim-ord-user').value,
      productosIds: document.getElementById('sim-ord-products').value.split(',').map(s => s.trim()),
      error: document.getElementById('sim-ord-error').value
    };
  }
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const text = await response.text();
    if (!response.ok) throw new Error(text || 'Error inyectando mock de fallo');
    
    showToast(`Mock de fallo inyectado con éxito en Kafka!`, 'success');
    globalRetriesCount++;
    updateDashboardStats();
  } catch (error) {
    showToast(error.message, 'error');
  }
}
