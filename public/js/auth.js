let currentUser = null;

function getToken() {
  return localStorage.getItem('inkwell_token');
}

function setToken(token) {
  localStorage.setItem('inkwell_token', token);
}

function removeToken() {
  localStorage.removeItem('inkwell_token');
}

function isAuthenticated() {
  return !!getToken() && !!currentUser;
}

function getCurrentUser() {
  return currentUser;
}

function openAuthModal(tab = 'login') {
  const modal = document.getElementById('auth-modal');
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  switchAuthTab(tab);
  setTimeout(() => {
    const input = modal.querySelector('input:not([type=hidden])');
    if (input) input.focus();
  }, 100);
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  modal.classList.add('hidden');
  document.body.style.overflow = '';
  clearAuthErrors();
  clearAuthForms();
}

function switchAuthTab(tab) {
  const tabs = document.querySelectorAll('.modal-tab');
  const panels = document.querySelectorAll('.modal-panel');

  tabs.forEach(t => {
    const isActive = t.id === `tab-${tab}`;
    t.classList.toggle('active', isActive);
    t.setAttribute('aria-selected', isActive);
  });

  panels.forEach(p => {
    p.classList.toggle('active', p.id === `panel-${tab}`);
  });
}

function clearAuthErrors() {
  document.getElementById('login-error').classList.add('hidden');
  document.getElementById('register-error').classList.add('hidden');
}

function clearAuthForms() {
  document.getElementById('login-form').reset();
  document.getElementById('register-form').reset();
}

function showAuthError(formId, message) {
  const el = document.getElementById(`${formId}-error`);
  el.textContent = message;
  el.classList.remove('hidden');
}

function updateNavbar() {
  const guestEl = document.getElementById('nav-guest');
  const authEl = document.getElementById('nav-auth');

  if (currentUser) {
    guestEl.classList.add('hidden');
    authEl.classList.remove('hidden');
    const letter = document.getElementById('nav-avatar-letter');
    letter.textContent = currentUser.username[0].toUpperCase();
    const avatar = document.getElementById('nav-avatar-btn');
    avatar.style.background = currentUser.avatar_color || 'var(--gradient-primary)';
    document.getElementById('dropdown-username').textContent = currentUser.username;
    document.getElementById('dropdown-email').textContent = currentUser.email;
  } else {
    guestEl.classList.remove('hidden');
    authEl.classList.add('hidden');
  }
}

async function initAuth() {
  const token = getToken();
  if (!token) {
    currentUser = null;
    updateNavbar();
    return;
  }
  try {
    currentUser = await AuthAPI.me();
    updateNavbar();
  } catch {
    removeToken();
    currentUser = null;
    updateNavbar();
  }
}

async function handleLogin(email, password) {
  const btn = document.getElementById('login-submit-btn');
  const btnText = document.getElementById('login-btn-text');
  btn.disabled = true;
  btnText.textContent = 'Signing in…';

  try {
    const { token, user } = await AuthAPI.login(email, password);
    setToken(token);
    currentUser = user;
    updateNavbar();
    closeAuthModal();
    showToast('Welcome back, ' + user.username + '! 👋', 'success');
    if (typeof onAuthChange === 'function') onAuthChange();
  } catch (err) {
    showAuthError('login', err.message);
  } finally {
    btn.disabled = false;
    btnText.textContent = 'Sign In';
  }
}

async function handleRegister(username, email, password) {
  const btn = document.getElementById('register-submit-btn');
  const btnText = document.getElementById('register-btn-text');
  btn.disabled = true;
  btnText.textContent = 'Creating account…';

  try {
    const { token, user } = await AuthAPI.register(username, email, password);
    setToken(token);
    currentUser = user;
    updateNavbar();
    closeAuthModal();
    showToast('Welcome to Inkwell, ' + user.username + '! ✦', 'success');
    if (typeof onAuthChange === 'function') onAuthChange();
  } catch (err) {
    showAuthError('register', err.message);
  } finally {
    btn.disabled = false;
    btnText.textContent = 'Create Account';
  }
}

function handleLogout() {
  removeToken();
  currentUser = null;
  updateNavbar();
  showToast('Logged out successfully.', 'info');
  if (typeof navigateTo === 'function') navigateTo('home');
}

function initAuthListeners() {
  document.getElementById('nav-login-btn').addEventListener('click', () => openAuthModal('login'));
  document.getElementById('nav-register-btn').addEventListener('click', () => openAuthModal('register'));
  document.getElementById('auth-modal-close').addEventListener('click', closeAuthModal);

  document.getElementById('tab-login').addEventListener('click', () => switchAuthTab('login'));
  document.getElementById('tab-register').addEventListener('click', () => switchAuthTab('register'));
  document.getElementById('switch-to-register').addEventListener('click', () => switchAuthTab('register'));
  document.getElementById('switch-to-login').addEventListener('click', () => switchAuthTab('login'));

  document.getElementById('auth-modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('auth-modal')) closeAuthModal();
  });

  document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    clearAuthErrors();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    if (!email || !password) {
      showAuthError('login', 'Please fill in all fields.');
      return;
    }
    handleLogin(email, password);
  });

  document.getElementById('register-form').addEventListener('submit', (e) => {
    e.preventDefault();
    clearAuthErrors();
    const username = document.getElementById('register-username').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    if (!username || !email || !password) {
      showAuthError('register', 'Please fill in all fields.');
      return;
    }
    handleRegister(username, email, password);
  });

  document.getElementById('nav-avatar-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const dropdown = document.getElementById('nav-dropdown');
    const btn = document.getElementById('nav-avatar-btn');
    const isOpen = !dropdown.classList.contains('hidden');
    dropdown.classList.toggle('hidden');
    btn.setAttribute('aria-expanded', !isOpen);
  });

  document.addEventListener('click', () => {
    document.getElementById('nav-dropdown').classList.add('hidden');
    document.getElementById('nav-avatar-btn').setAttribute('aria-expanded', 'false');
  });

  document.getElementById('dropdown-profile-btn').addEventListener('click', () => {
    if (typeof navigateTo === 'function') navigateTo('profile');
  });
  document.getElementById('dropdown-logout-btn').addEventListener('click', handleLogout);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!document.getElementById('auth-modal').classList.contains('hidden')) closeAuthModal();
    }
  });
}
