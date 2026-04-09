const express = require('express');
const router = express.Router();
const Store = require('../store');
const auth = require('../middleware/auth');

// GET all systems
router.get('/', auth, (req, res) => {
  res.json(Store.findAll());
});

// GET stats overview
router.get('/stats/overview', auth, (req, res) => {
  res.json(Store.stats());
});

// GET single system
router.get('/:id', auth, (req, res) => {
  const sys = Store.findById(req.params.id);
  if (!sys) return res.status(404).json({ error: 'System not found' });
  res.json(sys);
});

// POST control action
router.post('/:id/control', auth, (req, res) => {
  const { action } = req.body;
  const sys = Store.findById(req.params.id);
  if (!sys) return res.status(404).json({ error: 'System not found' });

  const validActions = ['restart', 'shutdown', 'sleep', 'lock', 'refresh'];
  if (!validActions.includes(action)) return res.status(400).json({ error: 'Invalid action' });

  let changes = { updatedAt: new Date() };
  if (action === 'shutdown' || action === 'sleep') {
    changes.status = 'offline';
    changes.lastActive = new Date();
    changes.cpuUsage = 0;
    changes.ramUsage = 0;
  } else if (action === 'restart') {
    changes.status = 'online';
    changes.cpuUsage = Math.floor(Math.random() * 30) + 5;
    changes.ramUsage = Math.floor(Math.random() * 35) + 20;
    changes.lastActive = new Date();
  } else if (action === 'refresh') {
    changes.cpuUsage = Math.floor(Math.random() * 80) + 5;
    changes.ramUsage = Math.floor(Math.random() * 70) + 15;
    changes.diskUsage = Math.floor(Math.random() * 60) + 20;
    changes.lastActive = new Date();
  } else if (action === 'lock') {
    changes.lastActive = new Date();
  }

  const updated = Store.update(req.params.id, changes);
  updated.issueLog = updated.issueLog || [];
  updated.issueLog.push(`${action.toUpperCase()} action at ${new Date().toISOString()}`);

  req.app.get('io').emit('systemUpdate', updated);
  res.json({ success: true, system: updated, message: `${action} executed on ${updated.systemName}` });
});

// POST uninstall software from one system
router.post('/:id/software/uninstall', auth, (req, res) => {
  const { softwareId } = req.body;
  const result = Store.uninstallSoftware(req.params.id, softwareId);
  if (!result) return res.status(404).json({ error: 'System or software not found' });
  req.app.get('io').emit('systemUpdate', result.system);
  res.json({ success: true, message: `${result.sw.name} uninstalled` });
});

// POST bulk uninstall across all systems
router.post('/software/bulk-uninstall', auth, (req, res) => {
  const { softwareName } = req.body;
  if (!softwareName) return res.status(400).json({ error: 'Software name required' });
  const count = Store.bulkUninstall(softwareName);
  // Emit updates for all systems
  Store.findAll().forEach(s => req.app.get('io').emit('systemUpdate', s));
  res.json({ success: true, message: `"${softwareName}" removed from ${count} instance(s)` });
});

// PATCH update maintenance date
router.patch('/:id/maintenance', auth, (req, res) => {
  const updated = Store.update(req.params.id, {
    lastMaintenance: new Date(),
    issueLog: [...(Store.findById(req.params.id)?.issueLog || []), `Maintenance done at ${new Date().toISOString()}`]
  });
  if (!updated) return res.status(404).json({ error: 'System not found' });
  req.app.get('io').emit('systemUpdate', updated);
  res.json({ success: true, system: updated });
});

module.exports = router;
