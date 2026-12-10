const express = require('express');
const cors = require('cors');
const { connectDB, dbState } = require('./utils/db');

const app = express();
app.use(cors());
app.use(express.json());

// Health must NOT wait for MongoDB: it is the probe that tells us whether
// the function itself is alive. Returns immediately even when the DB is down.
app.get('/api/health', (req, res) => res.json({ ok: true, shop: 'চুন্নু স্টোর', time: new Date().toISOString(), db: dbState() }));

// Connect to MongoDB before DB-backed API requests (cached on Vercel,
// see utils/db.js). connectDB() fails fast (max ~8s) and a failure returns
// 503 immediately instead of hanging until Vercel kills the function.
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    await connectDB();
    next();
  } catch (e) {
    res.status(503).json({ error: 'ডেটাবেজে সংযোগ হয়নি: ' + e.message, code: 'DB_UNAVAILABLE' });
  }
});

app.use('/api/categories', require('./routes/categories'));
app.use('/api/products', require('./routes/products'));
app.use('/api/shop', require('./routes/shop'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/admins', require('./routes/admins'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/reports', require('./routes/reports'));

// 404 for unknown /api routes
app.use('/api', (req, res) => res.status(404).json({ error: 'API route পাওয়া যায়নি: ' + req.path }));

// Generic error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'সার্ভার সমস্যা হয়েছে' });
});

module.exports = app;
