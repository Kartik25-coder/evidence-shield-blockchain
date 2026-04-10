/**
 * Audit Log Page Logic
 */
document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  setupSidebar();

  const user = api.getUser();
  if (user.role === 'viewer') {
    showToast('You do not have permission to view audit logs', 'warning');
    setTimeout(() => window.location.href = '/dashboard.html', 1500);
    return;
  }

  await loadAuditLogs();
});

let currentPage = 1;
const pageLimit = 15;

async function loadAuditLogs(page = 1) {
  currentPage = page;
  const actionFilter = document.getElementById('actionFilter')?.value || '';
  
  try {
    const params = { page, limit: pageLimit };
    if (actionFilter) params.action = actionFilter;

    const data = await api.getAuditLogs(params);
    if (!data.success) throw new Error('Failed to load audit logs');

    renderAuditTable(data.data);
    renderPagination(data.pagination);
  } catch (error) {
    showToast('Failed to load audit logs', 'error');
    console.error('Audit error:', error);
  }
}

function renderAuditTable(logs) {
  const tbody = document.getElementById('auditBody');
  if (!tbody) return;

  if (!logs || logs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-secondary" style="text-align:center;padding:40px;">
          <div class="empty-state">
            <div class="empty-icon">📋</div>
            <h3>No Audit Logs Found</h3>
            <p>System activity will appear here.</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = logs.map(log => `
    <tr>
      <td style="font-size:12px;color:var(--text-muted)">${formatDate(log.createdAt)}</td>
      <td><span class="action-badge action-${log.action}">${log.action}</span></td>
      <td>${log.userId?.username || 'System'} <span class="text-muted" style="font-size:11px">(${log.userId?.role || ''})</span></td>
      <td style="max-width:300px;font-size:13px;color:var(--text-secondary)">${log.details || '—'}</td>
      <td>${log.evidenceId ? `<span class="text-mono text-muted" style="font-size:11px">${log.evidenceId.originalName || log.evidenceId._id?.toString().substring(0, 8) || '—'}</span>` : '—'}</td>
      <td class="text-muted" style="font-size:11px">${log.ipAddress || '—'}</td>
    </tr>
  `).join('');
}

function renderPagination(pagination) {
  const container = document.getElementById('auditPagination');
  if (!container || !pagination) return;

  const { page, pages, total } = pagination;

  if (pages <= 1) {
    container.innerHTML = `<span class="text-muted" style="font-size:13px">${total} entries</span>`;
    return;
  }

  let html = `<button ${page === 1 ? 'disabled' : ''} onclick="loadAuditLogs(${page - 1})">← Prev</button>`;
  
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || (i >= page - 2 && i <= page + 2)) {
      html += `<button class="${i === page ? 'active' : ''}" onclick="loadAuditLogs(${i})">${i}</button>`;
    } else if (i === page - 3 || i === page + 3) {
      html += `<button disabled>...</button>`;
    }
  }

  html += `<button ${page === pages ? 'disabled' : ''} onclick="loadAuditLogs(${page + 1})">Next →</button>`;
  html += `<span class="text-muted" style="font-size:12px;margin-left:12px">${total} total</span>`;

  container.innerHTML = html;
}

function filterAuditLogs() {
  loadAuditLogs(1);
}
