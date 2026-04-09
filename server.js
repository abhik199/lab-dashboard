require('dotenv').config();
const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const cors = require('cors');
const path = require('path');
const Store = require('./store');

const authRoutes = require('./routes/auth');
const systemRoutes = require('./routes/systems');
const reportRoutes = require('./routes/reports');

const app = express();
const server = http.createServer(app);
const io = socketio(server, { cors: { origin: '*' } });

// Make io accessible in routes
app.set('io', io);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/systems', systemRoutes);
app.use('/api/reports', reportRoutes);

// Frontend
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Socket.IO
io.on('connection', (socket) => {
  console.log('🔌 Client connected:', socket.id);
  // Send current state immediately on connect
  socket.emit('init', Store.findAll());
  socket.on('disconnect', () => console.log('❌ Client disconnected:', socket.id));
});

// =====================================================
// Real-time simulation: update all systems every 12s
// =====================================================
setInterval(() => {
  const alerts = Store.simulateTick();
  // Broadcast updated systems
  Store.findAll().forEach(sys => io.emit('systemUpdate', sys));
  // Broadcast alerts
  alerts.forEach(alert => {
    io.emit('alert', alert);
    console.log(`🚨 Alert: [${alert.type}] ${alert.systemName}`);
  });
}, 12000);

// Start server (no MongoDB needed)
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('');
  console.log('╔═══════════════════════════════════════════════╗');
  console.log('║       PROJECT LAB – Dashboard Server          ║');
  console.log('║       Lab Incharge: Abhishek Kirar             ║');
  console.log(`║       http://localhost:${PORT}                     ║`);
  console.log('║       Login: project_lab / 1234                ║');
  console.log('╚═══════════════════════════════════════════════╝');
  console.log('');
  console.log('✅ 30 systems loaded into memory');
  console.log('✅ Real-time simulation active (12s intervals)');
  console.log('✅ Socket.IO ready');
});
