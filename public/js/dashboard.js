/* ======================================================
   PROJECT LAB Dashboard – Main JS
   Abhishek Kirar | Lab Incharge
====================================================== */

'use strict';

const API = {
  get: (url) => fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } }).then(r => r.json()),
  post: (url, data) => fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data)
  }).then(r => r.json()),
  patch: (url) => fetch(url, { method: 'PATCH', headers: { Authorization: `Bearer ${getToken()}` } }).then(r => r.json()),
};

function getToken() { return localStorage.getItem('lab_token') || ''; }

// ---- Auth Guard ----
(async () => {
  const token = getToken();
  if (!token) return window.location.href = '/login';
  try {
    const data = await fetch('/api/auth/verify', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json());
    if (!data.valid) { localStorage.clear(); window.location.href = '/login'; }
    else {
      const user = localStorage.getItem('lab_user') || data.user?.username || 'Admin';
      document.getElementById('sidebarUser').textContent = user;
    }
  } catch { window.location.href = '/login'; }
})();

// ---- State ----
let allSystems = [];
let alertLog = [];
let unreadNotifs = 0;
let charts = {};
let buzzerEnabled = true;
let audioCtx = null;

// ---- Audio Context ----
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playBuzzer(type = 'offline') {
  if (!buzzerEnabled) return;
  try {
    const ctx = getAudioCtx();
    const freqs = type === 'offline' ? [440, 330, 220] : [550, 440];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sawtooth'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.15);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.18);
    });
  } catch {}
}

// ---- Clock ----
function updateClock() {
  const el = document.getElementById('topbarTime');
  if (el) el.textContent = new Date().toLocaleTimeString('en-IN');
}
setInterval(updateClock, 1000);
updateClock();

// ---- Socket.IO ----
const socket = io();
socket.on('systemUpdate', (updated) => {
  const idx = allSystems.findIndex(s => s._id === updated._id);
  if (idx !== -1) allSystems[idx] = updated;
  else allSystems.push(updated);
  refreshCurrentSection();
  updateStatCards();
  updateSidebarBadge();
  updateMiniGrid();
});

socket.on('alert', (alert) => {
  addAlert(alert);
  showAlertPopup(alert);
  playBuzzer(alert.type);
});

// ---- Navigation ----
const sections = ['dashboard', 'systems', 'software', 'devices', 'analytics', 'reports', 'alerts'];
const pageTitles = {
  dashboard: 'Dashboard Overview',
  systems: 'System Control Panel',
  software: 'Software Management',
  devices: 'Device Status Monitor',
  analytics: 'Analytics & Performance',
  reports: 'Weekly Report',
  alerts: 'Alert Log'
};

let activeSection = 'dashboard';

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    const sec = item.dataset.section;
    navigateTo(sec);
  });
});

function navigateTo(sec) {
  activeSection = sec;
  sections.forEach(s => {
    document.getElementById(`section-${s}`)?.classList.remove('active');
    document.getElementById(`nav-${s}`)?.classList.remove('active');
  });
  document.getElementById(`section-${sec}`)?.classList.add('active');
  document.getElementById(`nav-${sec}`)?.classList.add('active');
  document.getElementById('pageTitle').textContent = pageTitles[sec];
  document.getElementById('breadcrumbSub').textContent = pageTitles[sec];
  renderSection(sec);
  // Close sidebar on mobile (with backdrop)
  if (window.innerWidth <= 900) closeSidebar();
}

function refreshCurrentSection() { renderSection(activeSection); }

function renderSection(sec) {
  if (sec === 'systems') renderSystemCards();
  else if (sec === 'software') renderSoftware();
  else if (sec === 'devices') renderDevices();
  else if (sec === 'analytics') renderAnalytics();
  else if (sec === 'dashboard') { updateStatCards(); updateMiniGrid(); }
}

// ---- Sidebar Toggle ----
const sidebar = document.getElementById('sidebar');
const backdrop = document.getElementById('sidebarBackdrop');

function openSidebar() {
  sidebar.classList.add('open');
  backdrop.classList.add('show');
  document.body.style.overflow = 'hidden';
}
function closeSidebar() {
  sidebar.classList.remove('open');
  backdrop.classList.remove('show');
  document.body.style.overflow = '';
}
function toggleSidebar() {
  if (sidebar.classList.contains('open')) closeSidebar();
  else openSidebar();
}

document.getElementById('sidebarToggle').addEventListener('click', toggleSidebar);
backdrop.addEventListener('click', closeSidebar);

// ---- Logout ----
function doLogout() {
  localStorage.clear();
  window.location.href = '/login';
}
document.getElementById('logoutBtn').addEventListener('click', doLogout);
document.getElementById('topbarLogout').addEventListener('click', doLogout);

// ---- Buzzer Toggle ----
document.getElementById('buzzerToggle').addEventListener('change', (e) => {
  buzzerEnabled = e.target.checked;
});

// ---- Notifications ----
document.getElementById('notifBtn').addEventListener('click', () => {
  document.getElementById('notifPanel').classList.toggle('hidden');
  unreadNotifs = 0;
  document.getElementById('notifCount').classList.add('hidden');
  document.getElementById('notifCount').textContent = '0';
});

document.getElementById('clearNotifs').addEventListener('click', () => {
  document.getElementById('notifList').innerHTML = '<div class="notif-empty">No notifications yet</div>';
  unreadNotifs = 0;
  document.getElementById('notifCount').classList.add('hidden');
});

// Close notif panel on outside click
document.addEventListener('click', (e) => {
  const panel = document.getElementById('notifPanel');
  const btn = document.getElementById('notifBtn');
  if (!panel.contains(e.target) && !btn.contains(e.target)) panel.classList.add('hidden');
});

// ---- Alert Popup ----
function showAlertPopup(alert) {
  const messages = {
    offline: `${alert.systemName} has gone OFFLINE`,
    keyboard: `Keyboard disconnected on ${alert.systemName}`,
    mouse: `Mouse disconnected on ${alert.systemName}`
  };
  document.getElementById('alertTitle').textContent = alert.type === 'offline' ? '🔴 System Offline' : '⚠️ Device Disconnected';
  document.getElementById('alertMessage').textContent = messages[alert.type] || 'Unknown event';
  const popup = document.getElementById('alertPopup');
  popup.classList.remove('hidden');
  addNotification(alert);
  setTimeout(() => popup.classList.add('hidden'), 5000);
}

document.getElementById('closeAlert').addEventListener('click', () => {
  document.getElementById('alertPopup').classList.add('hidden');
});

function addNotification(alert) {
  const list = document.getElementById('notifList');
  const empty = list.querySelector('.notif-empty');
  if (empty) empty.remove();
  const item = document.createElement('div');
  item.className = `notif-item${alert.type !== 'offline' ? ' warn' : ''}`;
  const icon = alert.type === 'offline' ? '🔴' : '⚠️';
  const msg = alert.type === 'offline' ? `${alert.systemName} went offline` :
    alert.type === 'keyboard' ? `Keyboard disconnected: ${alert.systemName}` : `Mouse disconnected: ${alert.systemName}`;
  item.innerHTML = `<div>${icon} ${msg}</div><div class="notif-time">${new Date(alert.time).toLocaleTimeString()}</div>`;
  list.prepend(item);
  unreadNotifs++;
  const cnt = document.getElementById('notifCount');
  cnt.textContent = unreadNotifs;
  cnt.classList.remove('hidden');
}

// ---- Alert Log ----
function addAlert(alert) {
  alertLog.unshift({ ...alert, receivedAt: new Date() });
  document.getElementById('alertBadgeNav').textContent = alertLog.length;
  if (activeSection === 'alerts') renderAlerts();
}

document.getElementById('clearAlertsBtn').addEventListener('click', () => {
  alertLog = [];
  document.getElementById('alertBadgeNav').textContent = '0';
  renderAlerts();
});

function renderAlerts() {
  const container = document.getElementById('alertLogContainer');
  if (!alertLog.length) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-check-circle"></i><p>No alerts yet. All systems normal.</p></div>';
    return;
  }
  container.innerHTML = alertLog.map(a => {
    const icon = a.type === 'offline' ? 'fa-plug-circle-xmark' : 'fa-unlink';
    const isWarn = a.type !== 'offline';
    const msg = a.type === 'offline' ? `<strong>${a.systemName}</strong> (${a.systemId}) went OFFLINE` :
      a.type === 'keyboard' ? `Keyboard disconnected on <strong>${a.systemName}</strong>` :
      `Mouse disconnected on <strong>${a.systemName}</strong>`;
    return `<div class="alert-log-item${isWarn ? ' warn' : ''}">
      <div class="alert-log-icon"><i class="fas ${icon}"></i></div>
      <div>
        <div class="alert-log-text">${msg}</div>
        <div class="alert-log-time">${new Date(a.receivedAt).toLocaleString()}</div>
      </div>
    </div>`;
  }).join('');
}

// ---- Fetch Data ----
async function loadData() {
  try {
    allSystems = await API.get('/api/systems');
    updateStatCards();
    updateSidebarBadge();
    updateMiniGrid();
    renderSection(activeSection);
  } catch (err) {
    console.error('Failed to load systems:', err);
  }
}

async function updateStatCards() {
  try {
    const stats = await API.get('/api/systems/stats/overview');
    document.getElementById('statTotal').textContent = stats.total || 30;
    document.getElementById('statOnline').textContent = stats.online || 0;
    document.getElementById('statOffline').textContent = stats.offline || 0;
    document.getElementById('statMaintenance').textContent = stats.needsMaintenance || 0;
    document.getElementById('statSoftware').textContent = stats.totalSoftware || 0;
    document.getElementById('statKeyboard').textContent = stats.keyboardDisconnected || 0;
    document.getElementById('statMouse').textContent = stats.mouseDisconnected || 0;
  } catch {}
}

function updateSidebarBadge() {
  const online = allSystems.filter(s => s.status === 'online').length;
  document.getElementById('onlineBadge').textContent = online;
}

// ---- Mini Grid ----
function updateMiniGrid() {
  const grid = document.getElementById('miniSystemGrid');
  if (!grid) return;
  grid.innerHTML = allSystems.map(s => {
    const num = s.systemNumber ? String(s.systemNumber).padStart(2, '0') : s.systemId?.slice(-2);
    return `<div class="mini-system-item ${s.status}" title="${s.systemId}" onclick="navigateTo('systems')">
      <div class="mini-sys-icon"><i class="fas fa-desktop"></i></div>
      <div class="mini-sys-num">PC${num}</div>
      <div class="mini-sys-label">${s.status}</div>
    </div>`;
  }).join('');
}

// ---- System Cards ----
function renderSystemCards() {
  const grid = document.getElementById('systemCardsGrid');
  const query = (document.getElementById('systemSearch')?.value || '').toLowerCase();
  const filter = document.getElementById('systemFilter')?.value || 'all';
  let filtered = allSystems.filter(s => {
    const matchQ = !query || s.systemName.toLowerCase().includes(query) || s.systemId.toLowerCase().includes(query) || s.ipAddress.includes(query);
    const matchF = filter === 'all' || s.status === filter;
    return matchQ && matchF;
  });
  if (!filtered.length) { grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-search"></i><p>No systems match your filter.</p></div>'; return; }
  grid.innerHTML = filtered.map(s => renderSystemCard(s)).join('');
  grid.querySelectorAll('.ctrl-btn').forEach(btn => {
    btn.addEventListener('click', () => handleControl(btn.dataset.id, btn.dataset.action));
  });
}

function renderSystemCard(s) {
  const num = String(s.systemNumber).padStart(2, '0');
  const lastActive = s.lastActive ? new Date(s.lastActive).toLocaleString() : 'N/A';
  const lastMaint = s.lastMaintenance ? new Date(s.lastMaintenance).toLocaleDateString() : 'N/A';
  const swCount = s.installedSoftware?.length || 0;
  const cpuPct = Math.round(s.cpuUsage || 0);
  const ramPct = Math.round(s.ramUsage || 0);
  const diskPct = Math.round(s.diskUsage || 0);
  const kbClass = s.keyboard === 'connected' ? 'conn' : 'disc';
  const msClass = s.mouse === 'connected' ? 'conn' : 'disc';
  const kbIcon = s.keyboard === 'connected' ? '✓' : '✗';
  const msIcon = s.mouse === 'connected' ? '✓' : '✗';
  return `<div class="system-card ${s.status}" id="card-${s._id}">
    <div class="sys-card-header">
      <div>
        <div class="sys-name"><i class="fas fa-desktop" style="color:var(--accent-cyan);margin-right:6px"></i>System ${num}</div>
        <div class="sys-id">${s.systemId}</div>
        <div class="sys-ip"><i class="fas fa-network-wired"></i> ${s.ipAddress}</div>
      </div>
      <span class="status-badge ${s.status}">${s.status === 'online' ? '● ONLINE' : '○ OFFLINE'}</span>
    </div>
    ${s.status === 'online' ? `<div class="sys-usage">
      <div class="usage-row">
        <span class="usage-label">CPU</span>
        <div class="usage-bar"><div class="usage-bar-fill cpu" style="width:${cpuPct}%"></div></div>
        <span class="usage-pct">${cpuPct}%</span>
      </div>
      <div class="usage-row">
        <span class="usage-label">RAM</span>
        <div class="usage-bar"><div class="usage-bar-fill ram" style="width:${ramPct}%"></div></div>
        <span class="usage-pct">${ramPct}%</span>
      </div>
      <div class="usage-row">
        <span class="usage-label">Disk</span>
        <div class="usage-bar"><div class="usage-bar-fill disk" style="width:${diskPct}%"></div></div>
        <span class="usage-pct">${diskPct}%</span>
      </div>
    </div>` : '<div style="color:var(--text-dim);font-size:12px;margin-bottom:14px"><i class="fas fa-power-off"></i> System offline – no metrics available</div>'}
    <div class="sys-meta">
      <span class="meta-tag ${kbClass}"><i class="fas fa-keyboard device-icon"></i>KB: ${kbIcon}</span>
      <span class="meta-tag ${msClass}"><i class="fas fa-computer-mouse device-icon"></i>MS: ${msIcon}</span>
      <span class="meta-tag info"><i class="fas fa-cube device-icon"></i>${swCount} SW</span>
    </div>
    <div class="sys-card-footer">
      <i class="fas fa-clock"></i> Last active: ${lastActive} &bull;
      <i class="fas fa-wrench"></i> Maint: ${lastMaint}
    </div>
    <div class="sys-controls">
      <button class="ctrl-btn restart" data-id="${s._id}" data-action="restart" title="Restart"><i class="fas fa-rotate-right"></i>Restart</button>
      <button class="ctrl-btn shutdown" data-id="${s._id}" data-action="shutdown" title="Shutdown"><i class="fas fa-power-off"></i>Shutdown</button>
      <button class="ctrl-btn sleep" data-id="${s._id}" data-action="sleep" title="Sleep"><i class="fas fa-moon"></i>Sleep</button>
      <button class="ctrl-btn lock" data-id="${s._id}" data-action="lock" title="Lock"><i class="fas fa-lock"></i>Lock</button>
      <button class="ctrl-btn" data-id="${s._id}" data-action="refresh" title="Refresh Status"><i class="fas fa-sync-alt"></i>Refresh</button>
    </div>
  </div>`;
}

async function handleControl(id, action) {
  const btn = document.querySelector(`[data-id="${id}"][data-action="${action}"]`);
  if (btn) { btn.disabled = true; btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i>`; }
  try {
    const res = await API.post(`/api/systems/${id}/control`, { action });
    if (res.success) {
      const idx = allSystems.findIndex(s => s._id === id);
      if (idx !== -1) allSystems[idx] = res.system;
      renderSystemCards();
      showToast(`✅ ${res.message}`);
    } else showToast(`❌ ${res.error}`, 'error');
  } catch { showToast('❌ Action failed', 'error'); }
}

// Search/Filter live update
document.getElementById('systemSearch')?.addEventListener('input', renderSystemCards);
document.getElementById('systemFilter')?.addEventListener('change', renderSystemCards);

// ---- Software ----
function renderSoftware() {
  const container = document.getElementById('softwareTableContainer');
  if (!allSystems.length) { container.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p>Loading...</p></div>'; return; }
  container.innerHTML = allSystems.map(s => {
    const swList = s.installedSoftware || [];
    return `<div class="software-system-block" id="sw-block-${s._id}">
      <div class="software-sys-header" onclick="toggleSwBlock('${s._id}')">
        <div>
          <div class="sw-sys-name"><i class="fas fa-desktop" style="color:var(--accent-cyan);margin-right:8px"></i>${s.systemName} <span style="font-size:10px;color:var(--text-dim);font-family:monospace">${s.systemId}</span></div>
          <div class="sw-count" style="margin-top:3px"><i class="fas fa-cube"></i> ${swList.length} software installed &bull; IP: ${s.ipAddress}</div>
        </div>
        <i class="fas fa-chevron-down sw-chevron" id="chev-${s._id}"></i>
      </div>
      <div class="software-sys-body" id="sw-body-${s._id}">
        ${swList.length === 0 ? '<p style="padding:16px;color:var(--text-dim);font-size:13px">No software installed.</p>' :
        `<table class="data-table"><thead><tr>
          <th>#</th><th>Software Name</th><th>Version</th><th>Installed Date</th><th>Action</th>
        </tr></thead><tbody>
        ${swList.map((sw, i) => `<tr>
          <td>${i + 1}</td>
          <td><i class="fas fa-cube" style="color:var(--accent-purple);margin-right:6px"></i>${sw.name}</td>
          <td><span style="color:var(--accent-cyan);font-size:12px">${sw.version}</span></td>
          <td>${sw.installedDate ? new Date(sw.installedDate).toLocaleDateString() : 'N/A'}</td>
          <td><button class="btn-uninstall" onclick="uninstallSoftware('${s._id}','${sw._id}','${sw.name}')">
            <i class="fas fa-trash"></i> Uninstall
          </button></td>
        </tr>`).join('')}
        </tbody></table>`}
      </div>
    </div>`;
  }).join('');
}

window.toggleSwBlock = (id) => {
  const body = document.getElementById(`sw-body-${id}`);
  const chev = document.getElementById(`chev-${id}`);
  body.classList.toggle('open');
  chev.classList.toggle('open');
};

window.uninstallSoftware = async (sysId, swId, name) => {
  if (!confirm(`Uninstall "${name}" from this system?`)) return;
  try {
    const res = await API.post(`/api/systems/${sysId}/software/uninstall`, { softwareId: swId });
    if (res.success) {
      const idx = allSystems.findIndex(s => s._id === sysId);
      if (idx !== -1) allSystems[idx].installedSoftware = allSystems[idx].installedSoftware.filter(s => s._id !== swId);
      renderSoftware();
      showToast(`✅ ${res.message}`);
    } else showToast(`❌ ${res.error}`, 'error');
  } catch { showToast('❌ Uninstall failed', 'error'); }
};

document.getElementById('bulkUninstallBtn')?.addEventListener('click', async () => {
  const name = document.getElementById('bulkSoftwareName').value.trim();
  if (!name) return showToast('❌ Enter a software name', 'error');
  if (!confirm(`Bulk uninstall "${name}" from ALL systems?`)) return;
  try {
    const res = await API.post('/api/systems/software/bulk-uninstall', { softwareName: name });
    if (res.success) {
      showToast(`✅ ${res.message}`);
      await loadData();
    } else showToast(`❌ ${res.error}`, 'error');
  } catch { showToast('❌ Bulk uninstall failed', 'error'); }
});

// ---- Devices ----
function renderDevices() {
  const tbody = document.getElementById('deviceTableBody');
  tbody.innerHTML = allSystems.map(s => {
    const D = (val) => `<span class="${val === 'connected' ? 'device-conn' : 'device-disc'}">
      <i class="fas ${val === 'connected' ? 'fa-circle-check' : 'fa-circle-xmark'} device-icon"></i>${val}
    </span>`;
    return `<tr>
      <td><strong>${s.systemName}</strong></td>
      <td><span style="font-size:11px;color:var(--text-dim);font-family:monospace">${s.systemId}</span></td>
      <td><span style="color:var(--accent-cyan)">${s.ipAddress}</span></td>
      <td>${D(s.keyboard)}</td>
      <td>${D(s.mouse)}</td>
      <td>${D(s.usb)}</td>
      <td>${D(s.networkCable)}</td>
    </tr>`;
  }).join('');
}

// ---- Analytics ----
function renderAnalytics() {
  const onCount = allSystems.filter(s => s.status === 'online').length;
  const offCount = allSystems.length - onCount;
  const avgCpu = allSystems.filter(s => s.status === 'online').reduce((a, b) => a + (b.cpuUsage || 0), 0) / (onCount || 1);
  const avgRam = allSystems.filter(s => s.status === 'online').reduce((a, b) => a + (b.ramUsage || 0), 0) / (onCount || 1);

  // Uptime Doughnut
  renderChart('chartUptime', 'doughnut', {
    labels: ['Online', 'Offline'],
    datasets: [{ data: [onCount, offCount], backgroundColor: ['#10b981', '#ef4444'], borderWidth: 0, hoverOffset: 6 }]
  }, {
    plugins: {
      legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 16 } },
      tooltip: { callbacks: { label: ctx => `${ctx.label}: ${ctx.raw} systems (${Math.round(ctx.raw / allSystems.length * 100)}%)` } }
    },
    cutout: '65%'
  });

  // Issue frequency bar (using offlineDuration)
  const top10 = [...allSystems].sort((a, b) => (b.offlineDuration || 0) - (a.offlineDuration || 0)).slice(0, 10);
  renderChart('chartIssues', 'bar', {
    labels: top10.map(s => `PC${String(s.systemNumber).padStart(2, '0')}`),
    datasets: [{
      label: 'Offline Duration (hrs)',
      data: top10.map(s => parseFloat((s.offlineDuration || 0).toFixed(2))),
      backgroundColor: 'rgba(239,68,68,0.5)',
      borderColor: '#ef4444',
      borderWidth: 1,
      borderRadius: 4
    }]
  }, {
    scales: {
      y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
      x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
    },
    plugins: { legend: { labels: { color: '#94a3b8' } } }
  });

  // CPU vs RAM scatter (top 15 online systems)
  const onlineSystems = allSystems.filter(s => s.status === 'online').slice(0, 15);
  renderChart('chartPerformance', 'bar', {
    labels: onlineSystems.map(s => `PC${String(s.systemNumber).padStart(2, '0')}`),
    datasets: [
      { label: 'CPU %', data: onlineSystems.map(s => Math.round(s.cpuUsage || 0)), backgroundColor: 'rgba(0,212,255,0.5)', borderColor: '#00d4ff', borderWidth: 1, borderRadius: 4 },
      { label: 'RAM %', data: onlineSystems.map(s => Math.round(s.ramUsage || 0)), backgroundColor: 'rgba(16,185,129,0.5)', borderColor: '#10b981', borderWidth: 1, borderRadius: 4 }
    ]
  }, {
    scales: {
      y: { max: 100, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
      x: { grid: { display: false }, ticks: { color: '#94a3b8', maxRotation: 45 } }
    },
    plugins: { legend: { labels: { color: '#94a3b8' } } }
  });

  // Software per system (top 10)
  const top10sw = [...allSystems].sort((a, b) => (b.installedSoftware?.length || 0) - (a.installedSoftware?.length || 0)).slice(0, 10);
  renderChart('chartSoftware', 'bar', {
    labels: top10sw.map(s => `PC${String(s.systemNumber).padStart(2, '0')}`),
    datasets: [{
      label: 'Software Count',
      data: top10sw.map(s => s.installedSoftware?.length || 0),
      backgroundColor: 'rgba(124,58,237,0.5)',
      borderColor: '#7c3aed',
      borderWidth: 1,
      borderRadius: 4
    }]
  }, {
    scales: {
      y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
      x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
    },
    plugins: { legend: { labels: { color: '#94a3b8' } } }
  });
}

function renderChart(canvasId, type, data, options = {}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  if (charts[canvasId]) { charts[canvasId].destroy(); }
  charts[canvasId] = new Chart(canvas, {
    type,
    data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 600 },
      ...options
    }
  });
}

// ---- Report Download ----
document.getElementById('downloadReportBtn')?.addEventListener('click', (e) => {
  const token = getToken();
  if (!token) { e.preventDefault(); showToast('❌ Not authenticated', 'error'); return; }
  // Append token to URL for download
  e.currentTarget.href = `/api/reports/weekly?token=${token}`;
});

// ---- Toast ----
function showToast(msg, type = 'success') {
  const t = document.createElement('div');
  t.style.cssText = `position:fixed;bottom:24px;right:24px;z-index:9999;
    background:${type === 'error' ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)'};
    border:1px solid ${type === 'error' ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.4)'};
    color:${type === 'error' ? '#fca5a5' : '#6ee7b7'};
    padding:12px 20px;border-radius:10px;font-size:13px;font-weight:600;
    font-family:Inter,sans-serif;backdrop-filter:blur(10px);
    animation:slideIn 0.3s ease;max-width:320px;`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// ---- Init ----
loadData();
// Reload data every 30s as fallback
setInterval(loadData, 30000);
