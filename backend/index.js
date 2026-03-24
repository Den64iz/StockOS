const express = require('express');
const cors = require('cors');
const path = require('path');

require('./db');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/products', require('./routes/products'));
app.use('/api/sales', require('./routes/sales'));
app.use('/api/shops', require('./routes/shops'));
app.use('/api/exchange', require('./routes/exchange'));

// Serve built frontend in production (Electron or npm start)
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(frontendDist, 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.STOCKOS_PORT || 3001;
const server = app.listen(PORT, () => {
  console.log(`\n  StockOS API running on http://localhost:${PORT}\n`);
});

module.exports = { app, server };
