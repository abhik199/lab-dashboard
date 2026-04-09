const mongoose = require('mongoose');

const softwareSchema = new mongoose.Schema({
  name: String,
  version: String,
  installedDate: { type: Date, default: Date.now }
});

const systemSchema = new mongoose.Schema({
  systemNumber: { type: Number, required: true, unique: true },
  systemId: { type: String, required: true, unique: true },
  systemName: { type: String, required: true },
  ipAddress: { type: String, required: true },
  status: { type: String, enum: ['online', 'offline'], default: 'offline' },
  cpuUsage: { type: Number, default: 0, min: 0, max: 100 },
  ramUsage: { type: Number, default: 0, min: 0, max: 100 },
  diskUsage: { type: Number, default: 0, min: 0, max: 100 },
  installedSoftware: [softwareSchema],
  keyboard: { type: String, enum: ['connected', 'disconnected'], default: 'connected' },
  mouse: { type: String, enum: ['connected', 'disconnected'], default: 'connected' },
  usb: { type: String, enum: ['connected', 'disconnected'], default: 'disconnected' },
  networkCable: { type: String, enum: ['connected', 'disconnected'], default: 'connected' },
  lastActive: { type: Date, default: Date.now },
  lastMaintenance: { type: Date, default: Date.now },
  uptimeHours: { type: Number, default: 0 },
  issueLog: [{ type: String }],
  offlineDuration: { type: Number, default: 0 },
  alertSent: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('System', systemSchema);
