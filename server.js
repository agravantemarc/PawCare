const express = require('express');
const sql = require('mssql'); 
const cors = require('cors');
require('dotenv').config();

if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_SETUP_TOKEN) {
  throw new Error('ADMIN_SETUP_TOKEN must be configured in production.');
}

const app = express();

// Middleware
// CORS: the frontend is served from this same server, so same-origin requests
// are always allowed. Other origins need to match CORS_ORIGIN (comma-separated).
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map(o => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(cors((req, callback) => {
  const origin = req.header('Origin');
  let allowed = false;
  if (!origin) {
    allowed = true;
  } else {
    let originHost = '';
    try { originHost = new URL(origin).host; } catch { originHost = ''; }
    const requestHost = req.header('X-Forwarded-Host') || req.header('Host');
    allowed =
      originHost === requestHost ||
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      allowedOrigins.includes(origin);
  }
  if (allowed) return callback(null, { origin: true, credentials: true });
  const err = new Error('Not allowed by CORS');
  err.status = 403;
  callback(err);
}));
app.use(express.json());

// Accept both PascalCase (First_Name, Customer_ID) and camelCase (firstName, customerId) request bodies
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    for (const key of Object.keys(req.body)) {
      const camel = key
        .replace(/_ID$/, '_Id')
        .replace(/_(\w)/g, (m, c) => c.toUpperCase())
        .replace(/^[A-Z]/, c => c.toLowerCase());
      if (camel !== key && req.body[camel] === undefined) {
        req.body[camel] = req.body[key];
      }
    }
  }
  next();
});

// MS SQL Connection Configuration (SQL authentication, works on Linux hosts / Azure SQL)
const dbHost = process.env.DB_HOST;
const dbName = process.env.DB_NAME || 'PawCareDB';

const sqlConfig = {
  server: dbHost,
  database: dbName,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 1433,
  options: {
    encrypt: true,
    trustServerCertificate: process.env.DB_TRUST_CERT === 'true'
  },
  // Free Azure SQL databases pause when idle; resuming can take up to a minute
  connectionTimeout: 60000,
  requestTimeout: 30000
};

// Create connection pool
let pool;

async function initializeDatabase() {
  try {
    pool = new sql.ConnectionPool(sqlConfig);
    await pool.connect();
    console.log('✓ Connected to MS SQL Server');
    return pool;
  } catch (err) {
    console.error('✗ Database connection failed:');
    console.dir(err, { depth: null });
    process.exit(1);
  }
}

// Import routes
const customerRoutes = require('./routes/customers');
const petRoutes = require('./routes/pets');
const groomerRoutes = require('./routes/groomers');
const serviceRoutes = require('./routes/services');
const userRoutes = require('./routes/users');
const appointmentRoutes = require('./routes/appointments');
const statusRoutes = require('./routes/statuses');
const transactionRoutes = require('./routes/transactions');
const adminSetupRoutes = require('./routes/adminSetup');
const reportRoutes = require('./routes/reports');

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'API is running', timestamp: new Date() });
});

// ---------------------------------------------------------------------------
// Frontend (React app in ./client) served from this same server / port
//   npm start    -> builds client/dist, then serves it as static files
//   npm run dev  -> runs Vite inside Express (hot reload), still one port
// ---------------------------------------------------------------------------
const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');

const CLIENT_DIR = path.join(__dirname, 'client');
const DIST_DIR = path.join(CLIENT_DIR, 'dist');
const DEV_MODE = process.argv.includes('--dev');

async function attachFrontend(server) {
  // Unknown /api routes return JSON 404 instead of the React page
  app.use('/api', (req, res) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}`, status: 404 });
  });

  if (DEV_MODE) {
    // Load Vite (installed in client/node_modules) through its ES module entry
    const vitePkgPath = require.resolve('vite/package.json', { paths: [CLIENT_DIR] });
    let esmEntry = require(vitePkgPath).exports['.'].import;
    if (typeof esmEntry === 'object') esmEntry = esmEntry.default;
    const { createServer } = await import(pathToFileURL(path.join(path.dirname(vitePkgPath), esmEntry)).href);
    const vite = await createServer({
      root: CLIENT_DIR,
      configFile: path.join(CLIENT_DIR, 'vite.config.js'),
      appType: 'spa',
      server: { middlewareMode: true, hmr: { server } }
    });
    app.use(vite.middlewares);
    console.log('⚡ Frontend: Vite dev mode (hot reload)');
    return;
  }

  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.warn('⚠ client/dist not found. Run "npm run build" (or use "npm start") to build the frontend.');
    return;
  }
  app.use(express.static(DIST_DIR));
  // Send index.html for any non-API route so React Router can handle it
  app.get('*', (req, res) => res.sendFile(path.join(DIST_DIR, 'index.html')));
  console.log('📦 Frontend: serving client/dist');
}

// Start server
const PORT = process.env.API_PORT || process.env.PORT || 5000;

initializeDatabase().then(async () => {
  app.use('/api/customers', customerRoutes(pool));
  app.use('/api/pets', petRoutes(pool));
  app.use('/api/groomers', groomerRoutes(pool));
  app.use('/api/services', serviceRoutes(pool));
  app.use('/api/users', userRoutes(pool));
  app.use('/api/appointments', appointmentRoutes(pool));
  app.use('/api/statuses', statusRoutes(pool));
  app.use('/api/transactions', transactionRoutes(pool));
  app.use('/api/reports', reportRoutes(pool));
  app.use('/api/admin-setup', adminSetupRoutes(pool));

  const server = http.createServer(app);
  await attachFrontend(server);

  // Error handling middleware (registered last so it catches everything above)
  app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error',
      status: err.status || 500
    });
  });

  server.listen(PORT, () => {
    console.log(`🚀 PawCare running on http://localhost:${PORT}`);
    console.log(`🔗 API: http://localhost:${PORT}/api`);
    console.log(`📊 Database: ${dbName} on ${dbHost}`);
    console.log(`🔗 Health check: http://localhost:${PORT}/api/health`);
  });
}).catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (pool) {
    await pool.close();
  }
  process.exit(0);
});

module.exports = app;