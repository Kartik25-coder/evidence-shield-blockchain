/**
 * Upload Page Logic
 */
document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  setupSidebar();

  const user = api.getUser();
  if (user.role === 'viewer') {
    showToast('You do not have permission to upload evidence', 'warning');
    setTimeout(() => window.location.href = '/dashboard.html', 1500);
    return;
  }

  initUpload();
});

function initUpload() {
  const uploadZone = document.getElementById('uploadZone');
  const fileInput = document.getElementById('fileInput');
  const filePreview = document.getElementById('filePreview');
  const uploadForm = document.getElementById('uploadForm');
  const submitBtn = document.getElementById('uploadBtn');
  const hashPreview = document.getElementById('hashPreview');
  const hashValue = document.getElementById('hashValue');
  const progressContainer = document.getElementById('progressContainer');
  const progressFill = document.getElementById('progressFill');
  const progressText = document.getElementById('progressText');
  const resultContainer = document.getElementById('resultContainer');

  let selectedFile = null;

  // Drag and drop
  ['dragenter', 'dragover'].forEach(event => {
    uploadZone.addEventListener(event, (e) => {
      e.preventDefault();
      uploadZone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(event => {
    uploadZone.addEventListener(event, (e) => {
      e.preventDefault();
      uploadZone.classList.remove('dragover');
    });
  });

  uploadZone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileSelect(e.target.files[0]);
    }
  });

  async function handleFileSelect(file) {
    selectedFile = file;

    // Show file preview
    filePreview.innerHTML = `
      <div class="file-preview">
        <div class="file-icon">${getFileIcon(file.type)}</div>
        <div class="file-info">
          <h4>${file.name}</h4>
          <p>${formatBytes(file.size)} • ${file.type || 'Unknown type'}</p>
        </div>
        <button class="remove-file" onclick="removeFile()">✕</button>
      </div>
    `;

    // Generate client-side hash preview
    hashPreview.style.display = 'block';
    hashValue.textContent = 'Computing hash...';

    try {
      const hash = await hashFile(file);
      hashValue.textContent = hash;
    } catch (err) {
      hashValue.textContent = 'Hash computation failed';
    }
  }

  window.removeFile = function() {
    selectedFile = null;
    fileInput.value = '';
    filePreview.innerHTML = '';
    hashPreview.style.display = 'none';
    resultContainer.innerHTML = '';
  };

  // Form submission
  uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!selectedFile) {
      showToast('Please select a file first', 'warning');
      return;
    }

    const caseId = document.getElementById('caseId').value.trim();
    const description = document.getElementById('description').value.trim();
    const tags = document.getElementById('tags').value.trim();

    if (!caseId || !description) {
      showToast('Case ID and Description are required', 'warning');
      return;
    }

    // Show progress
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Processing...';
    progressContainer.style.display = 'block';
    resultContainer.innerHTML = '';

    // Simulate progress stages
    updateProgress(10, 'Generating file hash...');

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('caseId', caseId);
    formData.append('description', description);
    formData.append('tags', tags);

    updateProgress(30, 'Uploading file to server...');

    try {
      updateProgress(50, 'Registering hash on blockchain...');

      const data = await api.uploadEvidence(formData);

      updateProgress(80, 'Confirming blockchain transaction...');

      await new Promise(r => setTimeout(r, 500));
      updateProgress(100, 'Complete!');

      if (data.success) {
        const ev = data.data;
        showToast('Evidence uploaded and registered on blockchain!', 'success');

        resultContainer.innerHTML = `
          <div class="verification-result success">
            <div class="verification-icon">✅</div>
            <h2>Evidence Registered Successfully</h2>
            <p>Your evidence has been securely stored and recorded on the blockchain.</p>
            
            <div class="verification-details" style="margin-top:24px;">
              <div class="detail-row">
                <span class="detail-label">Evidence ID</span>
                <span class="detail-value text-mono">${ev._id}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">File Hash (SHA-256)</span>
                <span class="detail-value text-mono" style="color:var(--accent-cyan)">${truncateHash(ev.fileHash, 20)}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Blockchain TX</span>
                <span class="detail-value text-mono">${ev.blockchainTxHash ? truncateHash(ev.blockchainTxHash, 20) : 'Pending'}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Status</span>
                <span class="badge badge-${ev.status}">${ev.status}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Timestamp</span>
                <span class="detail-value">${formatDate(ev.blockchainTimestamp || ev.createdAt)}</span>
              </div>
            </div>

            <div style="display:flex;gap:8px;margin-top:24px;justify-content:center;">
              <a href="/dashboard.html" class="btn btn-primary">📊 View Dashboard</a>
              <button class="btn btn-secondary" onclick="resetForm()">📁 Upload Another</button>
            </div>
          </div>
        `;
      }
    } catch (error) {
      updateProgress(100, 'Failed');
      showToast(error.message, 'error');

      resultContainer.innerHTML = `
        <div class="verification-result failure">
          <div class="verification-icon">❌</div>
          <h2>Upload Failed</h2>
          <p>${error.message}</p>
          <button class="btn btn-primary mt-4" onclick="resetForm()">Try Again</button>
        </div>
      `;
    }

    submitBtn.disabled = false;
    submitBtn.innerHTML = '⬆️ Upload & Register on Blockchain';
  });

  function updateProgress(percent, text) {
    progressFill.style.width = percent + '%';
    progressText.textContent = text;
  }

  window.resetForm = function() {
    uploadForm.reset();
    selectedFile = null;
    fileInput.value = '';
    filePreview.innerHTML = '';
    hashPreview.style.display = 'none';
    progressContainer.style.display = 'none';
    resultContainer.innerHTML = '';
  };
}
