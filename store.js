/* =========================================================
   Lab Dashboard – In-Memory Data Store (MongoDB Fallback)
   Works without MongoDB. Data resets on server restart.
========================================================= */

const SOFTWARE_POOL = [
  { name: 'Visual Studio Code', version: '1.87.0' },
  { name: 'Python 3.11', version: '3.11.4' },
  { name: 'Node.js', version: '20.11.0' },
  { name: 'Google Chrome', version: '122.0' },
  { name: 'Mozilla Firefox', version: '123.0' },
  { name: 'Microsoft Office', version: '2021' },
  { name: 'VLC Media Player', version: '3.0.20' },
  { name: '7-Zip', version: '23.01' },
  { name: 'Git', version: '2.43.0' },
  { name: 'Postman', version: '10.22' },
  { name: 'MySQL Workbench', version: '8.0.36' },
  { name: 'Java JDK 17', version: '17.0.10' },
  { name: 'Eclipse IDE', version: '2023-12' },
  { name: 'XAMPP', version: '8.2.4' },
  { name: 'WinRAR', version: '6.24' },
  { name: 'Zoom', version: '5.17' },
  { name: 'Notepad++', version: '8.6.4' },
  { name: 'Adobe Reader', version: '23.8' },
  { name: 'VirtualBox', version: '7.0.14' },
  { name: 'PuTTY', version: '0.80' },
  { name: 'FileZilla', version: '3.66' },
  { name: 'Sublime Text', version: '4.0' },
  { name: 'AutoCAD 2024', version: '24.0' },
  { name: 'MATLAB R2023b', version: '23.2' },
  { name: 'Android Studio', version: '2023.1' },
  { name: 'Docker Desktop', version: '4.28' },
  { name: 'WinSCP', version: '6.3' },
  { name: 'TeamViewer', version: '15.51' },
];

function randomSoftware(count) {
  const shuffled = [...SOFTWARE_POOL].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((s, i) => ({
    _id: `sw_${Date.now()}_${i}_${Math.random().toString(36).slice(2)}`,
    name: s.name,
    version: s.version,
    installedDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000)
  }));
}

function randomDate(daysAgoMax) {
  return new Date(Date.now() - Math.random() * daysAgoMax * 24 * 60 * 60 * 1000);
}

function generateSystems() {
  const systems = [];
  for (let i = 1; i <= 30; i++) {
    const num = String(i).padStart(2, '0');
    const isOnline = Math.random() > 0.2;
    systems.push({
      _id: `sys_${num}`,
      systemNumber: i,
      systemId: `CSE/PROJECT_LAB/SYSTEM_${num}`,
      systemName: `System ${num}`,
      ipAddress: `192.168.1.${100 + i}`,
      status: isOnline ? 'online' : 'offline',
      cpuUsage: isOnline ? Math.floor(Math.random() * 80) + 5 : 0,
      ramUsage: isOnline ? Math.floor(Math.random() * 70) + 10 : 0,
      diskUsage: Math.floor(Math.random() * 55) + 20,
      installedSoftware: randomSoftware(Math.floor(Math.random() * 10) + 5),
      keyboard: Math.random() > 0.05 ? 'connected' : 'disconnected',
      mouse: Math.random() > 0.05 ? 'connected' : 'disconnected',
      usb: Math.random() > 0.5 ? 'connected' : 'disconnected',
      networkCable: Math.random() > 0.08 ? 'connected' : 'disconnected',
      lastActive: randomDate(2),
      lastMaintenance: randomDate(60),
      uptimeHours: parseFloat((Math.random() * 200).toFixed(2)),
      offlineDuration: parseFloat((Math.random() * 10).toFixed(2)),
      issueLog: [
        `System initialized at ${new Date().toISOString()}`,
        `Last maintenance check on ${randomDate(30).toLocaleString()}`
      ],
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }
  return systems;
}

// The in-memory store
let _systems = generateSystems();

const Store = {
  // === FIND ===
  findAll() { return [..._systems].sort((a, b) => a.systemNumber - b.systemNumber); },
  findById(id) { return _systems.find(s => s._id === id) || null; },
  count(query = {}) {
    return _systems.filter(s => {
      if (query.status && s.status !== query.status) return false;
      if (query.keyboard && s.keyboard !== query.keyboard) return false;
      if (query.mouse && s.mouse !== query.mouse) return false;
      return true;
    }).length;
  },

  // === UPDATE ===
  update(id, changes) {
    const idx = _systems.findIndex(s => s._id === id);
    if (idx === -1) return null;
    _systems[idx] = { ..._systems[idx], ...changes, updatedAt: new Date() };
    return _systems[idx];
  },

  // === STATS ===
  stats() {
    const all = _systems;
    const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return {
      total: all.length,
      online: all.filter(s => s.status === 'online').length,
      offline: all.filter(s => s.status === 'offline').length,
      needsMaintenance: all.filter(s => new Date(s.lastMaintenance) < oneMonthAgo).length,
      totalSoftware: all.reduce((sum, s) => sum + s.installedSoftware.length, 0),
      keyboardDisconnected: all.filter(s => s.keyboard === 'disconnected').length,
      mouseDisconnected: all.filter(s => s.mouse === 'disconnected').length
    };
  },

  // === SOFTWARE ===
  uninstallSoftware(sysId, swId) {
    const idx = _systems.findIndex(s => s._id === sysId);
    if (idx === -1) return null;
    const sw = _systems[idx].installedSoftware.find(s => s._id === swId);
    if (!sw) return null;
    _systems[idx].installedSoftware = _systems[idx].installedSoftware.filter(s => s._id !== swId);
    _systems[idx].issueLog.push(`Software "${sw.name}" uninstalled at ${new Date().toISOString()}`);
    _systems[idx].updatedAt = new Date();
    return { system: _systems[idx], sw };
  },

  bulkUninstall(swName) {
    let count = 0;
    _systems.forEach((sys, idx) => {
      const before = sys.installedSoftware.length;
      _systems[idx].installedSoftware = sys.installedSoftware.filter(s => s.name !== swName);
      const removed = before - _systems[idx].installedSoftware.length;
      if (removed > 0) {
        count += removed;
        _systems[idx].issueLog.push(`Bulk uninstall of "${swName}" at ${new Date().toISOString()}`);
        _systems[idx].updatedAt = new Date();
      }
    });
    return count;
  },

  // === SIMULATION TICK ===
  simulateTick() {
    const alerts = [];
    _systems.forEach((sys, idx) => {
      const wasOnline = sys.status === 'online';
      const isOnline = Math.random() > 0.07;
      _systems[idx].status = isOnline ? 'online' : 'offline';

      if (isOnline) {
        _systems[idx].cpuUsage = Math.min(100, Math.max(5, sys.cpuUsage + (Math.random() * 20 - 10)));
        _systems[idx].ramUsage = Math.min(100, Math.max(10, sys.ramUsage + (Math.random() * 15 - 7)));
        _systems[idx].diskUsage = Math.min(100, Math.max(15, sys.diskUsage + (Math.random() * 4 - 1.5)));
        _systems[idx].lastActive = new Date();
        _systems[idx].uptimeHours = parseFloat((sys.uptimeHours + 15 / 3600).toFixed(4));
      } else {
        _systems[idx].offlineDuration = parseFloat((sys.offlineDuration + 15 / 3600).toFixed(4));
      }

      const kbBefore = sys.keyboard;
      const msBefore = sys.mouse;
      if (Math.random() < 0.015) _systems[idx].keyboard = sys.keyboard === 'connected' ? 'disconnected' : 'connected';
      if (Math.random() < 0.015) _systems[idx].mouse = sys.mouse === 'connected' ? 'disconnected' : 'connected';

      _systems[idx].updatedAt = new Date();

      if (wasOnline && !isOnline)
        alerts.push({ type: 'offline', systemName: sys.systemName, systemId: sys.systemId, time: new Date() });
      if (kbBefore === 'connected' && _systems[idx].keyboard === 'disconnected')
        alerts.push({ type: 'keyboard', systemName: sys.systemName, systemId: sys.systemId, time: new Date() });
      if (msBefore === 'connected' && _systems[idx].mouse === 'disconnected')
        alerts.push({ type: 'mouse', systemName: sys.systemName, systemId: sys.systemId, time: new Date() });
    });
    return alerts;
  }
};

module.exports = Store;
