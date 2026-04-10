/**
 * Login Page Logic
 */
document.addEventListener('DOMContentLoaded', () => {
  // If already logged in, redirect to dashboard
  if (api.isAuthenticated()) {
    window.location.href = '/dashboard.html';
    return;
  }

  const loginForm = document.getElementById('loginForm');
  const submitBtn = document.getElementById('loginBtn');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const errorMsg = document.getElementById('errorMsg');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
      showError('Please enter both username and password');
      return;
    }

    // Show loading state
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Authenticating...';
    hideError();

    try {
      const data = await api.login(username, password);
      
      if (data.success) {
        showToast(`Welcome back, ${data.data.username}!`, 'success');
        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 500);
      }
    } catch (error) {
      showError(error.message || 'Authentication failed');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '🔐 Sign In';
    }
  });

  function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.style.display = 'block';
  }

  function hideError() {
    errorMsg.style.display = 'none';
  }

  // Clear error on input
  [usernameInput, passwordInput].forEach(input => {
    input.addEventListener('input', hideError);
  });
});
