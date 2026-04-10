/**
 * Dashboard Page Logic
 */
document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  setupSidebar();

  await loadDashboard();
});

async function loadDashboard() {
  try {
    const data = await api.getEvidenceStats();
    if (!data.success) throw new Error('Failed to load stats');

    const stats = data.data;

    // Update stat cards
    animateCounter('totalEvidence', stats.total);
    animateCounter('verifiedEvidence', stats.verified + stats.registered);
    animateCounter('tamperedEvidence', stats.tampered);
    animateCounter('blockchainCount', stats.blockchainCount);

    // Render recent evidence table
    renderRecentEvidence(stats.recentEvidence);

  } catch (error) {
    console.error('Dashboard error:', error);
    showToast('Failed to load dashboard data', 'error');
  }
}

function animateCounter(elementId, target) {
  const el = document.getElementById(elementId);
  if (!el) return;

  let current = 0;
  const duration = 800;
  const step = target / (duration / 16);

  function update() {
    current += step;
    if (current >= target) {
      el.textContent = target;
      return;
    }
    el.textContent = Math.floor(current);
    requestAnimationFrame(update);
  }

  update();
}

function renderRecentEvidence(evidenceList) {
  const tbody = document.getElementById('recentEvidenceBody');
  if (!tbody) return;

  if (!evidenceList || evidenceList.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-secondary" style="text-align:center; padding:40px;">
          No evidence uploaded yet. <a href="/upload.html">Upload your first evidence →</a>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = evidenceList.map(ev => `
    <tr>
      <td>
        <span style="margin-right:8px">${getFileIcon(ev.fileType)}</span>
        <span class="text-truncate" title="${ev.originalName}">${ev.originalName}</span>
      </td>
      <td><span class="text-mono text-muted" style="font-size:12px">${ev.caseId}</span></td>
      <td><span class="badge badge-${ev.status}">${ev.status}</span></td>
      <td><span class="text-mono" style="font-size:11px">${truncateHash(ev.fileHash)}</span></td>
      <td class="text-muted">${formatDate(ev.createdAt)}</td>
      <td>
        <button class="btn btn-ghost" onclick="viewEvidence('${ev._id}')" title="View Details">👁️</button>
        <button class="btn btn-ghost" onclick="showQR('${ev._id}')" title="QR Code">📱</button>
      </td>
    </tr>
  `).join('');
}

async function viewEvidence(id) {
  try {
    const data = await api.getEvidenceById(id);
    if (!data.success) return;

    const ev = data.data;
    const modal = document.getElementById('evidenceModal');
    const content = document.getElementById('modalContent');

    content.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">
        <div style="font-size:32px">${getFileIcon(ev.fileType)}</div>
        <div>
          <h3 style="font-size:16px;margin-bottom:2px;">${ev.originalName}</h3>
          <span class="badge badge-${ev.status}">${ev.status}</span>
        </div>
      </div>

      <div class="verification-details">
        <div class="detail-row">
          <span class="detail-label">Case ID</span>
          <span class="detail-value">${ev.caseId}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Description</span>
          <span class="detail-value" style="max-width:70%">${ev.description}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">File Size</span>
          <span class="detail-value">${formatBytes(ev.fileSize)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">File Hash (SHA-256)</span>
          <span class="detail-value text-mono" style="color:var(--accent-cyan);font-size:10px">${ev.fileHash}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Blockchain TX</span>
          <span class="detail-value text-mono" style="font-size:10px">${truncateHash(ev.blockchainTxHash, 16)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Uploaded By</span>
          <span class="detail-value">${ev.uploadedBy?.username || 'Unknown'}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Uploaded At</span>
          <span class="detail-value">${formatDate(ev.createdAt)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Verifications</span>
          <span class="detail-value">${ev.verificationCount}</span>
        </div>
        ${ev.tags?.length > 0 ? `
        <div class="detail-row">
          <span class="detail-label">Tags</span>
          <span class="detail-value">${ev.tags.join(', ')}</span>
        </div>` : ''}
      </div>

      <div style="display:flex;gap:8px;margin-top:20px;">
        <button class="btn btn-primary" onclick="downloadEvidence('${ev._id}')">⬇️ Download</button>
        <button class="btn btn-secondary" onclick="showQR('${ev._id}')">📱 QR Code</button>
      </div>
    `;

    modal.style.display = 'flex';
  } catch (error) {
    showToast('Failed to load evidence details', 'error');
  }
}

async function downloadEvidence(id) {
  try {
    const response = await api.downloadEvidence(id);
    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition');
    let filename = 'evidence';
    if (disposition) {
      const match = disposition.match(/filename="?(.+)"?/);
      if (match) filename = match[1];
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Download started', 'success');
  } catch (error) {
    showToast('Download failed', 'error');
  }
}

async function showQR(id) {
  try {
    const data = await api.getEvidenceQR(id);
    if (!data.success) throw new Error('Failed to generate QR');

    const modal = document.getElementById('evidenceModal');
    const content = document.getElementById('modalContent');

    content.innerHTML = `
      <div class="qr-container">
        <h3 style="margin-bottom:16px;">Evidence QR Code</h3>
        <img src="${data.data.qrCode}" alt="Evidence QR Code" />
        <div class="hash-display" style="margin-top:16px;">
          <div class="hash-label">File Hash</div>
          ${data.data.fileHash}
        </div>
        <p class="text-muted" style="margin-top:12px;font-size:13px;">
          Scan this QR code to verify evidence authenticity
        </p>
      </div>
    `;

    modal.style.display = 'flex';
  } catch (error) {
    showToast('Failed to generate QR code', 'error');
  }
}

function closeModal() {
  const modal = document.getElementById('evidenceModal');
  if (modal) modal.style.display = 'none';
}
