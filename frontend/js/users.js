/**
 * Users Page Logic (Admin only)
 */
document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  setupSidebar();

  const currentUser = api.getUser();
  if (!currentUser || currentUser.role !== 'admin') {
    showToast('Only admins can access user management', 'warning');
    setTimeout(() => {
      window.location.href = '/dashboard.html';
    }, 900);
    return;
  }

  setupCreateUserForm();
  await loadUsers();
});

function setupCreateUserForm() {
  const form = document.getElementById('createUserForm');
  const button = document.getElementById('createUserBtn');

  if (!form || !button) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const username = document.getElementById('newUsername').value.trim();
    const email = document.getElementById('newEmail').value.trim();
    const password = document.getElementById('newPassword').value;

    if (!username || !email || !password) {
      showToast('Please fill all required fields', 'warning');
      return;
    }

    if (password.length < 6) {
      showToast('Password must be at least 6 characters', 'warning');
      return;
    }

    button.disabled = true;
    button.innerHTML = '<span class="spinner"></span> Creating...';

    try {
      const response = await api.register({
        username,
        email,
        password,
        role: 'viewer'
      });

      if (response.success) {
        showToast(`User ${username} created successfully`, 'success');
        form.reset();
        await loadUsers();
      }
    } catch (error) {
      showToast(error.message || 'Failed to create user', 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Create User';
    }
  });
}

async function loadUsers() {
  const tableBody = document.getElementById('usersTableBody');
  const currentUser = api.getUser();
  if (!tableBody) return;

  try {
    const response = await api.getUsers();

    if (!response.success || !Array.isArray(response.data)) {
      throw new Error('Could not load users');
    }

    const rows = response.data.map((user) => {
      const createdAt = formatDate(user.createdAt);
      const roleBadge = `badge-${user.role}`;
      const statusBadge = user.isActive ? 'badge-verified' : 'badge-failed';
      const statusText = user.isActive ? 'active' : 'inactive';
      const isCurrentUser = currentUser && currentUser._id === user._id;
      const actionButton = isCurrentUser
        ? '<span class="text-muted" style="font-size:12px;">Current user</span>'
        : `<button class="btn btn-danger" style="padding:6px 10px;font-size:12px;" onclick="deleteUser('${user._id}', '${user.username}')">Delete</button>`;

      return `
        <tr>
          <td>${user.username}</td>
          <td>${user.email}</td>
          <td><span class="badge ${roleBadge}">${user.role}</span></td>
          <td><span class="badge ${statusBadge}">${statusText}</span></td>
          <td>${createdAt}</td>
          <td>${actionButton}</td>
        </tr>
      `;
    }).join('');

    tableBody.innerHTML = rows || `
      <tr>
        <td colspan="6" style="text-align:center;padding:32px;" class="text-secondary">
          No users found.
        </td>
      </tr>
    `;
  } catch (error) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center;padding:32px;" class="text-error">
          Failed to load users.
        </td>
      </tr>
    `;
  }
}

window.deleteUser = async function(userId, username) {
  const confirmed = window.confirm(`Delete user '${username}'? This action cannot be undone.`);
  if (!confirmed) return;

  try {
    const response = await api.deleteUser(userId);
    if (response.success) {
      showToast(`User ${username} deleted`, 'success');
      await loadUsers();
    }
  } catch (error) {
    showToast(error.message || 'Failed to delete user', 'error');
  }
};
