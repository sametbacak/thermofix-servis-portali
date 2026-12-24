const API_BASE = 'http://localhost:5000/api';

function getToken() {
    return localStorage.getItem('tfx_token');
}

function getUser() {
    const raw = localStorage.getItem('tfx_user');
    return raw ? JSON.parse(raw) : null;
}

function saveSession(token, user) {
    localStorage.setItem('tfx_token', token);
    localStorage.setItem('tfx_user', JSON.stringify(user));
}

function logout() {
    localStorage.removeItem('tfx_token');
    localStorage.removeItem('tfx_user');
    window.location.href = 'login.html';
}

function requireAuth(expectedRole) {
    const token = getToken();
    const user = getUser();
    if (!token || !user) {
        window.location.href = 'login.html';
        return null;
    }
    if (expectedRole && user.role !== expectedRole) {
        alert('Bu sayfaya erişim yetkiniz yok.');
        window.location.href = 'login.html';
        return null;
    }
    return user;
}

async function apiRequest(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const token = getToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.message || 'Bir hata oluştu.');
    }
    return data;
}

function showAlert(containerId, message, type = 'danger') {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `<div class="alert alert-${type} alert-dismissible fade show" role="alert">
    ${message}
    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
  </div>`;
}

function statusBadge(status) {
    const map = {
        Beklemede: 'secondary',
        Atandi: 'info',
        Yolda: 'primary',
        Adreste: 'primary',
        TeklifOnayiBekliyor: 'warning text-dark',
        Onarimda: 'info text-dark',
        TeklifReddedildi: 'danger',
        Tamamlandi: 'success',
        Iptal: 'dark'
    };
    return `<span class="badge status-badge bg-${map[status] || 'secondary'}">${status}</span>`;
}