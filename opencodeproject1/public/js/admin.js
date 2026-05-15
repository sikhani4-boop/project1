const API = '/api/admin';
let token = localStorage.getItem('adminToken');
let currentView = 'dashboard';

async function apiFetch(url, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, { ...options, headers, credentials: 'include' });
  if (res.status === 401 || res.status === 403) {
    localStorage.removeItem('adminToken');
    token = null;
    document.getElementById('login-view').classList.remove('hidden');
    document.getElementById('dashboard-view').classList.add('hidden');
    return null;
  }
  return res.json();
}

function escapeHtml(str) {
  if (!str) return '-';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

function logout() {
  fetch(`${API}/logout`, { method: 'POST', credentials: 'include' });
  localStorage.removeItem('adminToken');
  token = null;
  document.getElementById('login-view').classList.remove('hidden');
  document.getElementById('dashboard-view').classList.add('hidden');
}

document.getElementById('logout-btn').addEventListener('click', logout);

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  document.getElementById('login-error').textContent = '';

  try {
    const res = await fetch(`${API}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      credentials: 'include'
    });
    const data = await res.json();
    if (data.token) {
      token = data.token;
      localStorage.setItem('adminToken', token);
      document.getElementById('login-view').classList.add('hidden');
      document.getElementById('dashboard-view').classList.remove('hidden');
      showView(currentView);
    } else {
      document.getElementById('login-error').textContent = data.error || 'Invalid credentials.';
    }
  } catch (err) {
    document.getElementById('login-error').textContent = 'Connection error.';
  }
});

document.querySelectorAll('.sidebar nav a').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.sidebar nav a').forEach(a => a.classList.remove('active'));
    link.classList.add('active');
    currentView = link.dataset.view;
    showView(currentView);
  });
});

async function showView(view) {
  const area = document.getElementById('content-area');
  switch (view) {
    case 'dashboard': await showDashboard(area); break;
    case 'contacts': await showContacts(area); break;
    case 'subscriptions': await showSubscriptions(area); break;
    case 'payments': await showPayments(area); break;
  }
}

async function showDashboard(area) {
  const data = await apiFetch(`${API}/stats`);
  if (!data) return;

  area.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <h3>Active Subscriptions</h3>
        <div class="value">${escapeHtml(String(data.activeSubscriptions))}</div>
      </div>
      <div class="stat-card">
        <h3>Pending</h3>
        <div class="value">${escapeHtml(String(data.pendingSubscriptions))}</div>
      </div>
      <div class="stat-card">
        <h3>Total Revenue</h3>
        <div class="value">$${Number(data.totalRevenue).toLocaleString()}</div>
      </div>
    </div>
    <div class="section-header"><h2>Recent Inquiries</h2></div>
    <table>
      <thead><tr><th>Gym</th><th>Contact</th><th>Email</th><th>Date</th></tr></thead>
      <tbody>
        ${data.recentContacts.map(c => `
          <tr><td>${escapeHtml(c.gym_name)}</td><td>${escapeHtml(c.contact_name)}</td><td>${escapeHtml(c.email)}</td><td>${new Date(c.created_at).toLocaleDateString()}</td></tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

async function showContacts(area) {
  const contacts = await apiFetch(`${API}/contacts`);
  if (!contacts) return;

  area.innerHTML = `
    <div class="section-header"><h2>All Contacts</h2></div>
    <table>
      <thead><tr><th>Gym</th><th>Name</th><th>Email</th><th>Phone</th><th>Message</th><th>Date</th></tr></thead>
      <tbody>
        ${contacts.map(c => `
          <tr><td>${escapeHtml(c.gym_name)}</td><td>${escapeHtml(c.contact_name)}</td><td>${escapeHtml(c.email)}</td><td>${escapeHtml(c.phone)}</td><td>${escapeHtml(c.message)}</td><td>${new Date(c.created_at).toLocaleDateString()}</td></tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

async function showSubscriptions(area) {
  const subs = await apiFetch(`${API}/subscriptions`);
  if (!subs) return;

  area.innerHTML = `
    <div class="section-header"><h2>Subscriptions</h2></div>
    <table>
      <thead><tr><th>Gym</th><th>Client</th><th>Email</th><th>Setup</th><th>Monthly</th><th>Status</th><th>Date</th></tr></thead>
      <tbody>
        ${subs.map(s => `
          <tr>
            <td>${escapeHtml(s.gym_name)}</td><td>${escapeHtml(s.contact_name)}</td><td>${escapeHtml(s.email)}</td>
            <td>${s.setup_paid ? '✓ Paid' : '○ Pending'}</td>
            <td>$${Number(s.monthly_fee).toLocaleString()}</td>
            <td><span class="badge badge-${s.status}">${escapeHtml(s.status)}</span></td>
            <td>${new Date(s.created_at).toLocaleDateString()}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

async function showPayments(area) {
  const payments = await apiFetch(`${API}/payments`);
  if (!payments) return;

  area.innerHTML = `
    <div class="section-header"><h2>Payments</h2></div>
    <table>
      <thead><tr><th>#</th><th>Gym</th><th>Amount</th><th>Type</th><th>Method</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
      <tbody>
        ${payments.map(p => `
          <tr>
            <td>${escapeHtml(String(p.id))}</td><td>${escapeHtml(p.gym_name)}</td><td>$${Number(p.amount).toLocaleString()}</td>
            <td>${escapeHtml(p.payment_type)}</td><td>${escapeHtml(p.method)}</td>
            <td><span class="badge badge-${p.status}">${escapeHtml(p.status)}</span></td>
            <td>${new Date(p.created_at).toLocaleDateString()}</td>
            <td>
              ${p.status === 'pending' ? `<button class="btn btn-success" onclick="confirmPayment(${p.id})">Confirm</button>` : '✓'}
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

async function confirmPayment(paymentId) {
  if (!confirm('Mark this payment as completed and generate receipt?')) return;

  const res = await fetch(`/api/payments/${paymentId}/confirm`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    credentials: 'include'
  });
  const data = await res.json();

  if (data.success) {
    alert('Payment confirmed!');
    showView('payments');
  } else {
    alert('Error: ' + (data.error || 'Failed to confirm payment.'));
  }
}

if (token) {
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('dashboard-view').classList.remove('hidden');
  showView('dashboard');
}
