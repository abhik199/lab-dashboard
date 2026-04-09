const express = require('express');
const router = express.Router();
const ExcelJS = require('exceljs');
const jwt = require('jsonwebtoken');
const Store = require('../store');

// Allow token via query string for file downloads
const authOrQuery = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1] || req.query.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch { return res.status(401).json({ error: 'Invalid token' }); }
};

router.get('/weekly', authOrQuery, async (req, res) => {
  try {
    const systems = Store.findAll();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'PROJECT LAB Dashboard – Abhishek Kirar';
    workbook.created = new Date();

    const DARK = 'FF0d1117';
    const HEADER_BG = 'FF161b22';
    const ROW_A = 'FF0f172a';
    const ROW_B = 'FF1e293b';

    const styleHeader = (row, fontColor) => {
      row.height = 28;
      row.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_BG } };
        cell.font = { color: { argb: fontColor }, bold: true, size: 11, name: 'Calibri' };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = { bottom: { style: 'medium', color: { argb: fontColor } } };
      });
    };

    const styleRow = (row, idx) => {
      row.height = 22;
      row.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? ROW_A : ROW_B } };
        cell.font = { color: { argb: 'FFcbd5e1' }, size: 10, name: 'Calibri' };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
    };

    // ======= SHEET 1: System Overview =======
    const s1 = workbook.addWorksheet('System Overview');
    s1.columns = [
      { header: 'System ID', key: 'sysId', width: 30 },
      { header: 'System Name', key: 'sysName', width: 14 },
      { header: 'IP Address', key: 'ip', width: 16 },
      { header: 'Status', key: 'status', width: 10 },
      { header: 'CPU (%)', key: 'cpu', width: 10 },
      { header: 'RAM (%)', key: 'ram', width: 10 },
      { header: 'Disk (%)', key: 'disk', width: 10 },
      { header: 'Uptime (hrs)', key: 'uptime', width: 13 },
      { header: 'Software Count', key: 'sw', width: 15 },
      { header: 'Keyboard', key: 'kb', width: 12 },
      { header: 'Mouse', key: 'ms', width: 12 },
      { header: 'USB', key: 'usb', width: 12 },
      { header: 'Network', key: 'net', width: 12 },
      { header: 'Last Active', key: 'lastActive', width: 22 },
      { header: 'Last Maintenance', key: 'lastMaint', width: 22 },
    ];
    styleHeader(s1.getRow(1), 'FF38bdf8');
    systems.forEach((s, idx) => {
      const row = s1.addRow({
        sysId: s.systemId, sysName: s.systemName, ip: s.ipAddress,
        status: s.status.toUpperCase(), cpu: Math.round(s.cpuUsage), ram: Math.round(s.ramUsage),
        disk: Math.round(s.diskUsage), uptime: parseFloat(s.uptimeHours.toFixed(2)),
        sw: s.installedSoftware.length, kb: s.keyboard, ms: s.mouse, usb: s.usb, net: s.networkCable,
        lastActive: s.lastActive ? new Date(s.lastActive).toLocaleString() : 'N/A',
        lastMaint: s.lastMaintenance ? new Date(s.lastMaintenance).toLocaleString() : 'N/A',
      });
      styleRow(row, idx);
      if (s.status === 'offline') { row.getCell(4).font = { color: { argb: 'FFf87171' }, bold: true, size: 10 }; }
      if (s.keyboard === 'disconnected') { row.getCell(10).font = { color: { argb: 'FFfbbf24' }, bold: true, size: 10 }; }
      if (s.mouse === 'disconnected') { row.getCell(11).font = { color: { argb: 'FFfbbf24' }, bold: true, size: 10 }; }
    });

    // ======= SHEET 2: Maintenance & Issues =======
    const s2 = workbook.addWorksheet('Maintenance & Issues');
    s2.columns = [
      { header: 'System ID', key: 'sysId', width: 30 },
      { header: 'System Name', key: 'sysName', width: 14 },
      { header: 'Issue / Event Log', key: 'issue', width: 60 },
      { header: 'Last Maintenance', key: 'maint', width: 22 },
      { header: 'Offline Duration (hrs)', key: 'offline', width: 22 },
    ];
    styleHeader(s2.getRow(1), 'FFfb923c');
    let rowIdx2 = 0;
    systems.forEach(s => {
      const logs = s.issueLog?.length ? s.issueLog : ['No issues recorded'];
      logs.forEach(log => {
        const row = s2.addRow({
          sysId: s.systemId, sysName: s.systemName, issue: log,
          maint: s.lastMaintenance ? new Date(s.lastMaintenance).toLocaleString() : 'N/A',
          offline: parseFloat((s.offlineDuration || 0).toFixed(2))
        });
        styleRow(row, rowIdx2++);
      });
    });

    // ======= SHEET 3: Software Inventory =======
    const s3 = workbook.addWorksheet('Software Inventory');
    s3.columns = [
      { header: 'System ID', key: 'sysId', width: 30 },
      { header: 'System Name', key: 'sysName', width: 14 },
      { header: 'Software Name', key: 'sw', width: 30 },
      { header: 'Version', key: 'ver', width: 14 },
      { header: 'Installed Date', key: 'date', width: 22 },
    ];
    styleHeader(s3.getRow(1), 'FF4ade80');
    let rowIdx3 = 0;
    systems.forEach(s => {
      s.installedSoftware.forEach(sw => {
        const row = s3.addRow({
          sysId: s.systemId, sysName: s.systemName,
          sw: sw.name, ver: sw.version,
          date: sw.installedDate ? new Date(sw.installedDate).toLocaleDateString() : 'N/A'
        });
        styleRow(row, rowIdx3++);
      });
    });

    // ======= SHEET 4: Device Status =======
    const s4 = workbook.addWorksheet('Device Status Log');
    s4.columns = [
      { header: 'System ID', key: 'sysId', width: 30 },
      { header: 'System Name', key: 'sysName', width: 14 },
      { header: 'Keyboard', key: 'kb', width: 14 },
      { header: 'Mouse', key: 'ms', width: 14 },
      { header: 'USB', key: 'usb', width: 14 },
      { header: 'Network Cable', key: 'net', width: 16 },
      { header: 'Current Status', key: 'status', width: 14 },
    ];
    styleHeader(s4.getRow(1), 'FFa78bfa');
    systems.forEach((s, idx) => {
      const row = s4.addRow({
        sysId: s.systemId, sysName: s.systemName,
        kb: s.keyboard, ms: s.mouse, usb: s.usb, net: s.networkCable,
        status: s.status.toUpperCase()
      });
      styleRow(row, idx);
      ['kb', 'ms', 'usb', 'net'].forEach((k, ci) => {
        const cell = row.getCell(ci + 3);
        if (row._cells && s[k === 'net' ? 'networkCable' : k] === 'disconnected') {
          cell.font = { color: { argb: 'FFf87171' }, bold: true, size: 10 };
        }
      });
    });

    // Send file
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const dateStr = new Date().toISOString().split('T')[0];
    res.setHeader('Content-Disposition', `attachment; filename="ProjectLab_WeeklyReport_${dateStr}.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();

  } catch (err) {
    console.error('Report error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
