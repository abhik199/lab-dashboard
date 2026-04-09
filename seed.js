require('dotenv').config();
const mongoose = require('mongoose');
const System = require('./models/System');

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

function getRandomSoftware(count) {
  const shuffled = [...SOFTWARE_POOL].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map(s => ({
    name: s.name,
    version: s.version,
    installedDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000)
  }));
}

function randomDate(daysAgo) {
  return new Date(Date.now() - Math.random() * daysAgo * 24 * 60 * 60 * 1000);
}

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  await System.deleteMany({});
  console.log('Cleared existing systems');

  const systems = [];
  for (let i = 1; i <= 30; i++) {
    const num = String(i).padStart(2, '0');
    const isOnline = Math.random() > 0.2;
    systems.push({
      systemNumber: i,
      systemId: `CSE/PROJECT_LAB/SYSTEM_${num}`,
      systemName: `System ${num}`,
      ipAddress: `192.168.1.${100 + i}`,
      status: isOnline ? 'online' : 'offline',
      cpuUsage: isOnline ? Math.floor(Math.random() * 85) + 5 : 0,
      ramUsage: isOnline ? Math.floor(Math.random() * 75) + 10 : 0,
      diskUsage: Math.floor(Math.random() * 60) + 20,
      installedSoftware: getRandomSoftware(Math.floor(Math.random() * 10) + 5),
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
      ]
    });
  }

  await System.insertMany(systems);
  console.log('✅ 30 Systems seeded successfully!');
  mongoose.disconnect();
}

seed().catch(err => { console.error(err); mongoose.disconnect(); });
