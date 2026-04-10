/**
 * Verify Page Logic
 */
document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  setupSidebar();
  initVerify();
});

function initVerify() {
  const verifyZone = document.getElementById('verifyZone');
  const verifyInput = document.getElementById('verifyInput');
  const filePreview = document.getElementById('verifyFilePreview');
  const verifyBtn = document.getElementById('verifyBtn');
  const resultContainer = document.getElementById('verifyResult');
  const hashInput = document.getElementById('hashInput');
  const verifyHashBtn = document.getElementById('verifyHashBtn');

  let selectedFile = null;

  // Tab switching
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanels.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
      resultContainer.innerHTML = '';
    });
  });

  // File upload for verification
  ['dragenter', 'dragover'].forEach(event => {
    verifyZone.addEventListener(event, (e) => {
      e.preventDefault();
      verifyZone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(event => {
    verifyZone.addEventListener(event, (e) => {
      e.preventDefault();
      verifyZone.classList.remove('dragover');
    });
  });

  verifyZone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) handleVerifyFile(files[0]);
  });

  verifyInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleVerifyFile(e.target.files[0]);
  });

  async function handleVerifyFile(file) {
    selectedFile = file;
    filePreview.innerHTML = `
      <div class="file-preview">
        <div class="file-icon">${getFileIcon(file.type)}</div>
        <div class="file-info">
          <h4>${file.name}</h4>
          <p>${formatBytes(file.size)} • ${file.type || 'Unknown type'}</p>
        </div>
        <button class="remove-file" onclick="clearVerifyFile()">✕</button>
      </div>
    `;
    verifyBtn.disabled = false;
  }

  window.clearVerifyFile = function() {
    selectedFile = null;
    verifyInput.value = '';
    filePreview.innerHTML = '';
    verifyBtn.disabled = true;
    resultContainer.innerHTML = '';
  };

  // Verify by file upload
  verifyBtn.addEventListener('click', async () => {
    if (!selectedFile) {
      showToast('Please select a file', 'warning');
      return;
    }

    verifyBtn.disabled = true;
    verifyBtn.innerHTML = '<span class="spinner"></span> Verifying...';
    resultContainer.innerHTML = '<div style="text-align:center;padding:40px;"><div class="spinner" style="width:32px;height:32px;border-width:3px;margin:0 auto;border-color:rgba(99,102,241,0.3);border-top-color:var(--accent-primary)"></div><p class="text-muted mt-3">Computing hash and checking blockchain...</p></div>';

    try {
      // First compute hash client-side
      const clientHash = await hashFile(selectedFile);

      const formData = new FormData();
      formData.append('file', selectedFile);

      const data = await api.verifyEvidence(formData);

      if (data.success) {
        renderVerificationResult(data, clientHash);
      }
    } catch (error) {
      showToast(error.message, 'error');
      resultContainer.innerHTML = `
        <div class="verification-result failure">
          <div class="verification-icon">⚠️</div>
          <h2>Verification Error</h2>
          <p>${error.message}</p>
        </div>
      `;
    }

    verifyBtn.disabled = false;
    verifyBtn.innerHTML = '🔍 Verify Evidence';
  });

  // Verify by hash
  verifyHashBtn.addEventListener('click', async () => {
    const hash = hashInput.value.trim();
    if (!hash) {
      showToast('Please enter a file hash', 'warning');
      return;
    }

    if (hash.length !== 64) {
      showToast('Invalid hash. SHA-256 hash should be 64 characters.', 'warning');
      return;
    }

    verifyHashBtn.disabled = true;
    verifyHashBtn.innerHTML = '<span class="spinner"></span> Checking...';

    try {
      const data = await api.verifyHash(hash);
      
      if (data.success) {
        const r = data.data;
        const isVerified = r.databaseMatch && r.blockchainMatch;

        resultContainer.innerHTML = `
          <div class="verification-result ${isVerified ? 'success' : 'failure'}">
            <div class="verification-icon">${isVerified ? '✅' : '❌'}</div>
            <h2>${isVerified ? 'Hash Verified' : 'Hash Not Found'}</h2>
            <p>${isVerified ? 'This hash exists in both the database and blockchain.' : 'This hash could not be verified.'}</p>
            
            <div class="verification-details" style="margin-top:24px;">
              <div class="detail-row">
                <span class="detail-label">Database Record</span>
                <span class="detail-value">${r.databaseMatch ? '✅ Found' : '❌ Not found'}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Blockchain Record</span>
                <span class="detail-value">${r.blockchainMatch ? '✅ Found' : '❌ Not found'}</span>
              </div>
              ${r.evidence ? `
              <div class="detail-row">
                <span class="detail-label">Case ID</span>
                <span class="detail-value">${r.evidence.caseId}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">File Name</span>
                <span class="detail-value">${r.evidence.originalName}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Uploaded</span>
                <span class="detail-value">${formatDate(r.evidence.createdAt)}</span>
              </div>
              ` : ''}
            </div>
          </div>
        `;
      }
    } catch (error) {
      showToast(error.message, 'error');
    }

    verifyHashBtn.disabled = false;
    verifyHashBtn.innerHTML = '🔍 Verify Hash';
  });
}

function renderVerificationResult(data, clientHash) {
  const container = document.getElementById('verifyResult');
  const isVerified = data.verified;
  const info = data.data;

  container.innerHTML = `
    <div class="verification-result ${isVerified ? 'success' : 'failure'}">
      <div class="verification-icon">${isVerified ? '✅' : '❌'}</div>
      <h2>${isVerified ? 'Evidence Verified' : 'Verification Failed'}</h2>
      <p>${info.message}</p>
      
      <div class="verification-details" style="margin-top:24px;">
        <div class="detail-row">
          <span class="detail-label">File Hash (SHA-256)</span>
          <span class="detail-value text-mono" style="color:var(--accent-cyan);font-size:11px">${clientHash}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Database Match</span>
          <span class="detail-value">${info.evidence ? '✅ Matched' : '❌ No match'}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Blockchain Match</span>
          <span class="detail-value">${info.blockchainRecord?.exists ? '✅ Matched' : '❌ No match'}</span>
        </div>
        ${isVerified && info.evidence ? `
        <div class="detail-row">
          <span class="detail-label">Case ID</span>
          <span class="detail-value">${info.evidence.caseId}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">File Name</span>
          <span class="detail-value">${info.evidence.originalName}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Uploaded By</span>
          <span class="detail-value">${info.evidence.uploadedBy?.username || 'Unknown'}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Upload Date</span>
          <span class="detail-value">${formatDate(info.evidence.createdAt)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Verification Count</span>
          <span class="detail-value">${info.evidence.verificationCount}</span>
        </div>
        ` : ''}
      </div>
    </div>
  `;
}
