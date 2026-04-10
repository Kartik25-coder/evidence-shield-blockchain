/**
 * Signup Page Logic (Public viewer registration)
 */
document.addEventListener('DOMContentLoaded', () => {
  if (api.isAuthenticated()) {
    window.location.href = '/dashboard.html';
    return;
  }

  const form = document.getElementById('signupForm');
  const button = document.getElementById('signupBtn');
  const errorMsg = document.getElementById('errorMsg');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    hideError();

    if (!username || !email || !password || !confirmPassword) {
      showError('Please fill all fields');
      return;
    }

    if (password.length < 6) {
      showError('Password must be at least 6 characters');
      return;
    }

    if (password !== confirmPassword) {
      showError('Passwords do not match');
      return;
    }

    button.disabled = true;
    button.innerHTML = '<span class="spinner"></span> Creating account...';

    try {
      const data = await api.signup({ username, email, password });

      if (data.success) {
        showToast(`Welcome, ${data.data.username}!`, 'success');
        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 500);
      }
    } catch (error) {
      showError(error.message || 'Signup failed');
      button.disabled = false;
      button.textContent = '✅ Create Viewer Account';
    }
  });

  function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.style.display = 'block';
  }

  function hideError() {
    errorMsg.style.display = 'none';
  }

  ['username', 'email', 'password', 'confirmPassword'].forEach((id) => {
    document.getElementById(id).addEventListener('input', hideError);
  });
});
