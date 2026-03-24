# StockOS

Jewelry & accessories inventory and sales tracking system. Local-first, offline-capable, built for future Electron migration.

## Quick Start

```bash
# Install all dependencies
npm install
cd backend && npm install && cd ..
cd frontend && npm install && cd ..

# Start development servers
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

## Tech Stack

- **Backend:** Node.js + Express + better-sqlite3 (SQLite)
- **Frontend:** React + Vite + TailwindCSS v4
- **Charts:** Recharts
- **Barcode:** @zxing/library (webcam), @ericblade/quagga2 (image), tesseract.js (OCR fallback)
- **Database:** SQLite (local file: `backend/stockos.db`)

## Features

- **Stock Management** — Full inventory table with filters, search, sort, pagination
- **Barcode Scanner** — Webcam live scan, photo upload with barcode detection, manual input
- **Sales Tracking** — Record sales in USD/EUR/TRY with live currency conversion
- **Dashboard** — Revenue charts, stock breakdowns, top selling models
- **CSV Import** — Bulk import from ShopVS exports with column mapping
- **Shop Management** — Add, rename, delete shops

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/products | List products (with filters, pagination) |
| GET | /api/products/barcode/:code | Lookup by barcode |
| GET | /api/products/filters | Get distinct filter values |
| GET | /api/products/stats | Stock counts by status |
| POST | /api/products | Create single product |
| POST | /api/products/bulk | Bulk import products |
| PUT | /api/products/:id | Update product |
| GET | /api/sales | List sales (with filters) |
| POST | /api/sales | Record a sale |
| PUT | /api/sales/:id/cancel | Cancel a sale |
| GET | /api/sales/stats | Revenue statistics |
| GET | /api/sales/export | Export sales CSV |
| GET | /api/shops | List shops |
| POST | /api/shops | Create shop |
| PUT | /api/shops/:id | Rename shop |
| DELETE | /api/shops/:id | Delete shop |
| GET | /api/exchange/rates | Get USD exchange rates |

## Electron Migration Guide

This app is designed for easy migration to Electron:

1. **All data flows through the REST API** — no localStorage or browser storage is used for persistent data. The frontend only communicates via `/api/*` endpoints.

2. **Embed Express in Electron's main process:**
   ```js
   // main.js (Electron)
   const { app, BrowserWindow } = require('electron');
   const path = require('path');

   // Start the Express server
   require('./backend/index.js');

   function createWindow() {
     const win = new BrowserWindow({ width: 1400, height: 900 });
     // In production, serve the built frontend
     win.loadFile(path.join(__dirname, 'frontend/dist/index.html'));
   }

   app.whenReady().then(createWindow);
   ```

3. **Build the frontend for production:**
   ```bash
   cd frontend && npm run build
   ```
   This creates `frontend/dist/` with static files that Electron serves directly.

4. **Configure SQLite path** for Electron's user data directory:
   ```js
   // In backend/db.js, change the path:
   const dbPath = process.env.ELECTRON
     ? path.join(app.getPath('userData'), 'stockos.db')
     : path.join(__dirname, 'stockos.db');
   ```

5. **Camera access** works in Electron with standard `getUserMedia` — ensure the `media` permission is enabled in `webPreferences`.

6. **Package with electron-builder** or similar tool for distribution.
