require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./config/db');
const contactRoutes = require('./routes/contact');
const githubStatsRoutes = require('./routes/githubStats');

const app = express();
const PORT = process.env.PORT || 5000;

// --- Security & parsing middleware ---
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST'],
  })
);
app.use(express.json({ limit: '10kb' })); // small limit - this API only accepts short text payloads

// --- Request logging (simple, dependency-free) ---
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// --- Routes ---
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.use('/api/contact', contactRoutes);
app.use('/api/github-stats', githubStatsRoutes);

// --- 404 handler ---
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// --- Global error handler ---
app.use((err, req, res, next) => {
  console.error('[server] unhandled error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: 'Internal server error',
  });
});

// --- Start ---
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`[server] running on http://localhost:${PORT}`);
  });
});
