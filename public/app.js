// Backend orqali ochilsa (masalan Render yoki localhost:7777) API shu domenda.
// Live Server'da (5500) ochilsa, backend 7777-portda bo'ladi.
const API =
  window.location.port === '5500' ? `http://${window.location.hostname}:7777` : '';

const state = {
  user: null,
  users: [],
  incoming: [],
  outgoing: [],
  connections: [],
};

const el = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function api(path, { method = 'GET', body } = {}) {
  const options = {
    method,
    credentials: 'include',
    headers: {},
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${API}${path}`, options);
  const text = await response.text();

  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // backend ko'pincha oddiy matn qaytaradi
  }

  if (!response.ok) {
    const message =
      typeof data === 'string'
        ? data
        : data?.message || data?.error || `Xatolik (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

let toastTimer = null;
function toast(message, type = '') {
  const node = el('toast');
  node.textContent = message;
  node.className = `toast ${type}`;
  node.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.add('hidden'), 3500);
}

function avatarHtml(user, size = '') {
  const name = (user?.firstName || '?').trim();
  const initial = escapeHtml(name.charAt(0).toUpperCase() || '?');
  const src = user?.avatar
    ? `<img src="${escapeHtml(user.avatar)}" alt="" onerror="this.remove()">`
    : '';
  return `<div class="avatar ${size}">${initial}${src}</div>`;
}

function setAvatar(node, user) {
  if (!node) return;
  node.innerHTML = '';
  node.textContent = (user?.firstName || '?').charAt(0).toUpperCase() || '?';
  if (user?.avatar) {
    const img = new Image();
    img.alt = '';
    img.src = user.avatar;
    img.onerror = () => img.remove();
    node.appendChild(img);
  }
}

function fullName(user) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ');
}

/* ---------- Auth ---------- */

function showAuth() {
  el('auth-view').classList.remove('hidden');
  el('app-view').classList.add('hidden');
}

function showApp() {
  el('auth-view').classList.add('hidden');
  el('app-view').classList.remove('hidden');
  el('side-name').textContent = fullName(state.user);
  setAvatar(el('side-avatar'), state.user);
}

function switchAuthTab(name) {
  el('login-form').classList.toggle('hidden', name !== 'login');
  el('signup-form').classList.toggle('hidden', name !== 'signup');

  const switchBtn = el('auth-switch-btn');
  switchBtn.dataset.authTab = name === 'login' ? 'signup' : 'login';
  switchBtn.textContent = name === 'login' ? "Ro'yxatdan o'tish" : 'Kirish';
  el('auth-switch-text').textContent =
    name === 'login' ? "Hisobingiz yo'qmi?" : 'Hisobingiz bormi?';
}

async function handleLogin(event) {
  event.preventDefault();
  const form = event.target;
  const email = form.email.value.trim();
  const password = form.password.value;

  try {
    state.user = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    form.reset();
    showApp();
    fillProfileForm();
    renderProfile();
    el('edit-card').classList.add('hidden');
    await loadAllData();
    toast('Xush kelibsiz!', 'success');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function handleSignup(event) {
  event.preventDefault();
  const form = event.target;
  const payload = {
    firstName: form.firstName.value.trim().toLowerCase(),
    lastName: form.lastName.value.trim().toLowerCase(),
    email: form.email.value.trim(),
    phoneNumber: form.phoneNumber.value.trim(),
    gender: form.gender.value,
    password: form.password.value,
  };

  try {
    await api('/auth/signup', { method: 'POST', body: payload });
    form.reset();
    toast("Ro'yxatdan o'tdingiz. Endi kiring.", 'success');
    switchAuthTab('login');
    el('login-form').email.value = payload.email;
    el('login-form').password.focus();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function handleLogout() {
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch (error) {
    // cookie baribir tozalanadi
  }
  state.user = null;
  state.users = [];
  state.incoming = [];
  state.outgoing = [];
  state.connections = [];
  showAuth();
  switchAuthTab('login');
  toast('Tizimdan chiqdingiz');
}

/* ---------- Profile ---------- */

function renderProfile() {
  const user = state.user;
  if (!user) return;

  setAvatar(el('profile-avatar'), user);
  el('profile-name').textContent = fullName(user);
  el('profile-role').textContent = user.role || '';
  el('profile-about').textContent = user.about || '';

  const meta = [];
  if (user.email) meta.push(`Email: ${user.email}`);
  if (user.phoneNumber) meta.push(`Telefon: ${user.phoneNumber}`);
  if (user.age) meta.push(`Yosh: ${user.age}`);
  if (user.gender) meta.push(`Jins: ${user.gender === 'male' ? 'Erkak' : 'Ayol'}`);
  el('profile-meta').innerHTML = meta
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('');

  const skills = Array.isArray(user.skills) ? user.skills : [];
  el('profile-skills').innerHTML = skills
    .map((skill) => `<span class="chip">${escapeHtml(skill)}</span>`)
    .join('');

  updateProfileStats();
}

function updateProfileStats() {
  const node = el('profile-stats');
  if (!node) return;
  node.textContent = `${state.connections.length} aloqa · ${state.incoming.length} kelgan so'rov · ${state.outgoing.length} yuborilgan so'rov`;
}

function fillProfileForm() {
  const form = el('profile-form');
  const user = state.user;
  if (!user) return;

  form.firstName.value = user.firstName || '';
  form.lastName.value = user.lastName || '';
  form.phoneNumber.value = user.phoneNumber || '';
  form.age.value = user.age || '';
  form.gender.value = user.gender || 'male';
  form.avatar.value = user.avatar || '';
  form.about.value = user.about || '';
  form.skills.value = Array.isArray(user.skills) ? user.skills.join(', ') : '';
}

async function handleProfileUpdate(event) {
  event.preventDefault();
  const form = event.target;

  const payload = {
    firstName: form.firstName.value.trim().toLowerCase(),
    lastName: form.lastName.value.trim().toLowerCase(),
    phoneNumber: form.phoneNumber.value.trim(),
    gender: form.gender.value,
    avatar: form.avatar.value.trim(),
    about: form.about.value.trim(),
    skills: form.skills.value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  };

  if (form.age.value !== '') {
    payload.age = Number(form.age.value);
  }

  try {
    const result = await api('/profile/update', { method: 'PATCH', body: payload });
    state.user = result.user || state.user;
    renderProfile();
    fillProfileForm();
    el('side-name').textContent = fullName(state.user);
    setAvatar(el('side-avatar'), state.user);
    el('edit-card').classList.add('hidden');
    await loadAllData();
    toast(result.message || 'Profil yangilandi', 'success');
  } catch (error) {
    toast(error.message, 'error');
  }
}

/* ---------- Data loading ---------- */

function emptyHtml(text) {
  return `<p class="empty">${escapeHtml(text)}</p>`;
}

async function loadUsers() {
  const search = el('user-search').value.trim();
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const result = await api(`/user/list${query}`);
  state.users = result.users || [];
  renderUsers();
}

function connectionStatus(userId) {
  if (state.connections.some((user) => user._id === userId)) return 'connected';
  if (state.outgoing.some((item) => item.user?._id === userId)) return 'outgoing';
  if (state.incoming.some((item) => item.user?._id === userId)) return 'incoming';
  return 'none';
}

function renderUsers() {
  const container = el('users-list');

  if (!state.users.length) {
    container.innerHTML = emptyHtml('Foydalanuvchilar topilmadi.');
    return;
  }

  container.innerHTML = state.users
    .map((user) => {
      const status = connectionStatus(user._id);
      let action = `<button class="btn btn-primary btn-sm" data-follow="${escapeHtml(user._id)}">Follow</button>`;
      if (status === 'connected') {
        action = `<button class="btn btn-ghost btn-sm" disabled>Aloqada</button>`;
      } else if (status === 'outgoing') {
        action = `<button class="btn btn-ghost btn-sm" disabled>Yuborilgan</button>`;
      } else if (status === 'incoming') {
        action = `<button class="btn btn-ghost btn-sm" disabled>So'rov yubordi</button>`;
      }

      const skills = Array.isArray(user.skills) ? user.skills : [];
      const chips = skills
        .slice(0, 4)
        .map((skill) => `<span class="chip">${escapeHtml(skill)}</span>`)
        .join('');

      return `
        <article class="user-card">
          <div class="user-card-head">
            ${avatarHtml(user)}
            <div>
              <strong>${escapeHtml(fullName(user))}</strong>
              <small>${escapeHtml(user.role || '')}</small>
            </div>
          </div>
          <p>${escapeHtml(user.about || '')}</p>
          <div class="chips">${chips}</div>
          <div class="user-card-actions">${action}</div>
        </article>
      `;
    })
    .join('');
}

async function loadRequests() {
  const result = await api('/user/me/requests');
  state.incoming = result.incoming || [];
  state.outgoing = result.outgoing || [];
  renderRequests();
  updateProfileStats();
}

function requestItemHtml(item, actionsHtml) {
  return `
    <div class="list-item">
      ${avatarHtml(item.user)}
      <div class="list-item-body">
        <strong>${escapeHtml(fullName(item.user))}</strong>
        <small>${escapeHtml(item.user?.about || '')}</small>
      </div>
      ${actionsHtml}
    </div>
  `;
}

function renderRequests() {
  const incomingNode = el('incoming-list');
  const outgoingNode = el('outgoing-list');

  incomingNode.innerHTML = state.incoming.length
    ? state.incoming
        .map((item) =>
          requestItemHtml(
            item,
            `<div class="list-item-actions">
              <button class="btn btn-success btn-sm" data-receive="accepted" data-connection="${escapeHtml(item.connectionId)}">Qabul qilish</button>
              <button class="btn btn-danger btn-sm" data-receive="rejected" data-connection="${escapeHtml(item.connectionId)}">Rad etish</button>
            </div>`,
          ),
        )
        .join('')
    : emptyHtml("Kelgan so'rovlar yo'q.");

  outgoingNode.innerHTML = state.outgoing.length
    ? state.outgoing
        .map((item) =>
          requestItemHtml(
            item,
            `<div class="list-item-actions"><span class="chip">Kutilmoqda</span></div>`,
          ),
        )
        .join('')
    : emptyHtml("Yuborilgan so'rovlar yo'q.");

  const badge = el('requests-badge');
  if (state.incoming.length) {
    badge.textContent = state.incoming.length;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

async function loadConnections() {
  const result = await api('/user/me/connections');
  state.connections = result.connections || [];
  renderConnections();
  updateProfileStats();
}

function renderConnections() {
  const container = el('connections-list');

  if (!state.connections.length) {
    container.innerHTML = emptyHtml("Hozircha aloqalar yo'q.");
    return;
  }

  container.innerHTML = state.connections
    .map(
      (user) => `
      <article class="user-card">
        <div class="user-card-head">
          ${avatarHtml(user)}
          <div>
            <strong>${escapeHtml(fullName(user))}</strong>
            <small>Aloqada</small>
          </div>
        </div>
      </article>
    `,
    )
    .join('');
}

async function loadAllData() {
  try {
    await Promise.all([loadUsers(), loadRequests(), loadConnections()]);
  } catch (error) {
    if (error.status === 401) return handleUnauthorized();
    toast(error.message, 'error');
  }
  // Holatlar o'zgargach foydalanuvchilar ro'yxatini qayta chizamiz
  renderUsers();
  updateProfileStats();
}

async function handleFollow(userId) {
  try {
    await api(`/connection/request/followRequest/${encodeURIComponent(userId)}`, {
      method: 'POST',
    });
    await loadAllData();
    toast("Follow so'rovi yuborildi", 'success');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function handleReceive(status, connectionId) {
  try {
    await api(
      `/connection/recieve/${encodeURIComponent(status)}/${encodeURIComponent(connectionId)}`,
      { method: 'POST' },
    );
    await loadAllData();
    toast(status === 'accepted' ? "So'rov qabul qilindi" : "So'rov rad etildi", 'success');
  } catch (error) {
    toast(error.message, 'error');
  }
}

function handleUnauthorized() {
  state.user = null;
  showAuth();
  toast('Iltimos, qaytadan kiring', 'error');
}

/* ---------- Tabs ---------- */

function switchAppTab(name) {
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === name);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== `tab-${name}`);
  });
}

/* ---------- Init ---------- */

async function init() {
  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
  });
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchAppTab(btn.dataset.tab));
  });

  el('login-form').addEventListener('submit', handleLogin);
  el('signup-form').addEventListener('submit', handleSignup);
  el('logout-btn').addEventListener('click', handleLogout);
  el('profile-form').addEventListener('submit', handleProfileUpdate);

  el('edit-profile-btn').addEventListener('click', () => {
    el('edit-card').classList.toggle('hidden');
    if (!el('edit-card').classList.contains('hidden')) {
      fillProfileForm();
      el('edit-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  el('cancel-edit-btn').addEventListener('click', () => {
    fillProfileForm();
    el('edit-card').classList.add('hidden');
  });

  el('user-search-btn').addEventListener('click', async () => {
    try {
      await loadUsers();
    } catch (error) {
      if (error.status === 401) return handleUnauthorized();
      toast(error.message, 'error');
    }
  });
  el('user-search').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') el('user-search-btn').click();
  });

  el('users-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-follow]');
    if (button) handleFollow(button.dataset.follow);
  });

  el('incoming-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-receive]');
    if (button) handleReceive(button.dataset.receive, button.dataset.connection);
  });

  try {
    state.user = await api('/profile');
    showApp();
    fillProfileForm();
    renderProfile();
    await loadAllData();
  } catch (error) {
    if (error.status !== 401) {
      console.warn(error.message);
    }
    showAuth();
  }
}

init();
