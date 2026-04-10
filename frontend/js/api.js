/**
 * API Client - Handles all HTTP requests to the backend
 */
const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('token');
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('token', token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  getUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  }

  setUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
  }

  isAuthenticated() {
    return !!this.token;
  }

  async request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const headers = {};

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers: { ...headers, ...options.headers }
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          this.clearToken();
          window.location.href = '/index.html';
          return;
        }
        throw new Error(data.message || 'Request failed');
      }

      return data;
    } catch (error) {
      throw error;
    }
  }

  // Auth
  async login(username, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    if (data.success) {
      this.setToken(data.data.token);
      this.setUser(data.data);
    }
    return data;
  }

  async register(userData) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  }

  async signup(userData) {
    const data = await this.request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(userData)
    });

    if (data.success) {
      this.setToken(data.data.token);
      this.setUser(data.data);
    }

    return data;
  }

  async getMe() {
    return this.request('/auth/me');
  }

  async getUsers() {
    return this.request('/auth/users');
  }

  async deleteUser(userId) {
    return this.request(`/auth/users/${userId}`, {
      method: 'DELETE'
    });
  }

  // Evidence
  async uploadEvidence(formData) {
    return this.request('/evidence/upload', {
      method: 'POST',
      body: formData
    });
  }

  async getEvidence(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/evidence?${query}`);
  }

  async getEvidenceById(id) {
    return this.request(`/evidence/${id}`);
  }

  async getEvidenceStats() {
    return this.request('/evidence/stats');
  }

  async verifyEvidence(formData) {
    return this.request('/evidence/verify', {
      method: 'POST',
      body: formData
    });
  }

  async verifyHash(hash) {
    return this.request('/evidence/verify-hash', {
      method: 'POST',
      body: JSON.stringify({ hash })
    });
  }

  async downloadEvidence(id) {
    const url = `${API_BASE}/evidence/${id}/download`;
    const response = await fetch(url, {
      headers: { 'Authorization': `Bearer ${this.token}` }
    });
    if (!response.ok) throw new Error('Download failed');
    return response;
  }

  async getEvidenceQR(id) {
    return this.request(`/evidence/${id}/qr`);
  }

  // Audit
  async getAuditLogs(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/audit?${query}`);
  }

  async getAuditStats() {
    return this.request('/audit/stats');
  }

  async getEvidenceAudit(evidenceId) {
    return this.request(`/audit/evidence/${evidenceId}`);
  }
}

// Singleton
const api = new ApiClient();

// ─── Toast Notifications ───
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = {
    success: '✅',
    error: '❌',
    info: 'ℹ️',
    warning: '⚠️'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => toast.remove(), 4500);
}

// ─── Auth Guard ───
function requireAuth() {
  if (!api.isAuthenticated()) {
    window.location.href = '/index.html';
    return false;
  }
  return true;
}

// ─── Format Helpers ───
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function truncateHash(hash, len = 12) {
  if (!hash) return '—';
  return hash.substring(0, len) + '...' + hash.substring(hash.length - 6);
}

function getFileIcon(mimeType) {
  if (!mimeType) return '📄';
  if (mimeType.startsWith('image')) return '🖼️';
  if (mimeType.startsWith('video')) return '🎬';
  if (mimeType.includes('pdf')) return '📕';
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
  if (mimeType.includes('excel') || mimeType.includes('sheet')) return '📊';
  if (mimeType.includes('zip') || mimeType.includes('rar')) return '📦';
  return '📄';
}

// ─── Client-side SHA-256 Hash ───
async function hashFile(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// ─── Setup Sidebar ───
function setupSidebar() {
  const user = api.getUser();
  if (!user) return;

  // Set user info
  const userAvatar = document.getElementById('userAvatar');
  const userName = document.getElementById('userName');
  const userRole = document.getElementById('userRole');

  if (userAvatar) userAvatar.textContent = user.username.charAt(0).toUpperCase();
  if (userName) userName.textContent = user.username;
  if (userRole) userRole.textContent = user.role;

  // Hide admin-only links for non-admins
  const adminLinks = document.querySelectorAll('[data-role="admin"]');
  if (user.role !== 'admin') {
    adminLinks.forEach(link => link.style.display = 'none');
  }

  // Hide investigator links for viewers
  const investigatorLinks = document.querySelectorAll('[data-role="investigator"]');
  if (user.role === 'viewer') {
    investigatorLinks.forEach(link => link.style.display = 'none');
  }

  // Set active nav link
  const currentPage = window.location.pathname.split('/').pop() || 'dashboard.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    if (link.getAttribute('href') === currentPage) {
      link.classList.add('active');
    }
  });

  // Mobile menu toggle
  const menuBtn = document.getElementById('mobileMenuBtn');
  const sidebar = document.querySelector('.sidebar');
  if (menuBtn && sidebar) {
    const closeSidebar = () => sidebar.classList.remove('open');
    const isMobileView = () => window.matchMedia('(max-width: 768px)').matches;

    menuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });

    document.addEventListener('click', (event) => {
      if (!isMobileView()) return;
      if (!sidebar.classList.contains('open')) return;
      if (sidebar.contains(event.target) || menuBtn.contains(event.target)) return;
      closeSidebar();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeSidebar();
    });

    sidebar.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        if (isMobileView()) closeSidebar();
      });
    });
  }

  // Logout
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      api.clearToken();
      window.location.href = '/index.html';
    });
  }
}
