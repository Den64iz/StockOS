const express = require('express');
const router = express.Router();
const db = require('../db');

// POST /api/sales — create sale
router.post('/', (req, res, next) => {
  try {
    const { product_id, barcode, shop_id, sold_by, sale_price, sale_currency, sale_price_usd, exchange_rate, notes } = req.body;

    if (!product_id || !shop_id || !sale_price || !sale_currency) {
      return res.status(400).json({ error: 'product_id, shop_id, sale_price, and sale_currency are required' });
    }

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(product_id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.status === 'sold') return res.status(400).json({ error: 'Product is already sold' });

    const createSale = db.transaction(() => {
      const result = db.prepare(`
        INSERT INTO sales (product_id, barcode, shop_id, sold_by, sale_price, sale_currency, sale_price_usd, exchange_rate, notes)
        VALUES (@product_id, @barcode, @shop_id, @sold_by, @sale_price, @sale_currency, @sale_price_usd, @exchange_rate, @notes)
      `).run({
        product_id,
        barcode: barcode || product.barcode,
        shop_id,
        sold_by: sold_by || null,
        sale_price,
        sale_currency,
        sale_price_usd: sale_price_usd || sale_price,
        exchange_rate: exchange_rate || 1,
        notes: notes || null,
      });

      db.prepare("UPDATE products SET status = 'sold' WHERE id = ?").run(product_id);

      return result.lastInsertRowid;
    });

    const saleId = createSale();
    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleId);
    res.status(201).json(sale);
  } catch (err) { next(err); }
});

// GET /api/sales — list with filters
router.get('/', (req, res, next) => {
  try {
    const { shop_id, currency, from, to, cancelled, page = 1, limit = 50 } = req.query;
    const conditions = [];
    const params = {};

    if (shop_id) { conditions.push('s.shop_id = @shop_id'); params.shop_id = Number(shop_id); }
    if (currency) { conditions.push('s.sale_currency = @currency'); params.currency = currency; }
    if (from) { conditions.push('s.sold_at >= @from'); params.from = from; }
    if (to) { conditions.push('s.sold_at <= @to'); params.to = to + 'T23:59:59'; }
    if (cancelled !== undefined && cancelled !== '') {
      conditions.push('s.cancelled = @cancelled');
      params.cancelled = Number(cancelled);
    }

    const whereClause = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const offset = (Number(page) - 1) * Number(limit);

    const total = db.prepare(`SELECT COUNT(*) as total FROM sales s ${whereClause}`).get(params).total;

    const data = db.prepare(`
      SELECT s.*, p.model, p.tipi, p.cinsi, sh.name as shop_name
      FROM sales s
      LEFT JOIN products p ON s.product_id = p.id
      LEFT JOIN shops sh ON s.shop_id = sh.id
      ${whereClause}
      ORDER BY s.sold_at DESC
      LIMIT @limit OFFSET @offset
    `).all({ ...params, limit: Number(limit), offset });

    res.json({ data, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / Number(limit)) });
  } catch (err) { next(err); }
});

// PUT /api/sales/:id/cancel
router.put('/:id/cancel', (req, res, next) => {
  try {
    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    if (sale.cancelled) return res.status(400).json({ error: 'Sale is already cancelled' });

    const cancelSale = db.transaction(() => {
      db.prepare("UPDATE sales SET cancelled = 1, cancelled_at = datetime('now') WHERE id = ?").run(sale.id);
      db.prepare("UPDATE products SET status = 'returned' WHERE id = ?").run(sale.product_id);
    });

    cancelSale();
    res.json({ success: true });
  } catch (err) { next(err); }
});

// GET /api/sales/stats
router.get('/stats', (req, res, next) => {
  try {
    const totalRevenue = db.prepare('SELECT COALESCE(SUM(sale_price_usd), 0) as total FROM sales WHERE cancelled = 0').get().total;
    const totalSales = db.prepare('SELECT COUNT(*) as count FROM sales WHERE cancelled = 0').get().count;

    const byShop = db.prepare(`
      SELECT sh.name as shop, COALESCE(SUM(s.sale_price_usd), 0) as revenue, COUNT(*) as count
      FROM sales s LEFT JOIN shops sh ON s.shop_id = sh.id
      WHERE s.cancelled = 0 GROUP BY s.shop_id
    `).all();

    const byCurrency = db.prepare(`
      SELECT sale_currency as currency, COALESCE(SUM(sale_price_usd), 0) as revenue, COUNT(*) as count
      FROM sales WHERE cancelled = 0 GROUP BY sale_currency
    `).all();

    const byDay = db.prepare(`
      SELECT DATE(sold_at) as date, COALESCE(SUM(sale_price_usd), 0) as revenue, COUNT(*) as count
      FROM sales WHERE cancelled = 0 AND sold_at >= date('now', '-30 days')
      GROUP BY DATE(sold_at) ORDER BY date
    `).all();

    const topModels = db.prepare(`
      SELECT p.model, COUNT(*) as count, COALESCE(SUM(s.sale_price_usd), 0) as revenue
      FROM sales s LEFT JOIN products p ON s.product_id = p.id
      WHERE s.cancelled = 0 AND p.model IS NOT NULL
      GROUP BY p.model ORDER BY count DESC LIMIT 10
    `).all();

    res.json({ totalRevenue, totalSales, byShop, byCurrency, byDay, topModels });
  } catch (err) { next(err); }
});

// GET /api/sales/export
router.get('/export', (req, res, next) => {
  try {
    const rows = db.prepare(`
      SELECT s.sold_at, s.barcode, p.model, sh.name as shop, s.sold_by,
             s.sale_price, s.sale_currency, s.sale_price_usd, s.exchange_rate,
             CASE WHEN s.cancelled = 1 THEN 'Cancelled' ELSE 'Active' END as status, s.notes
      FROM sales s
      LEFT JOIN products p ON s.product_id = p.id
      LEFT JOIN shops sh ON s.shop_id = sh.id
      ORDER BY s.sold_at DESC
    `).all();

    const headers = ['Date', 'Barcode', 'Model', 'Shop', 'Sold By', 'Sale Price', 'Currency', 'USD Price', 'Exchange Rate', 'Status', 'Notes'];
    const csv = [
      headers.join(','),
      ...rows.map(r => [
        r.sold_at, r.barcode, `"${(r.model || '').replace(/"/g, '""')}"`,
        `"${(r.shop || '').replace(/"/g, '""')}"`, `"${(r.sold_by || '').replace(/"/g, '""')}"`,
        r.sale_price, r.sale_currency, r.sale_price_usd, r.exchange_rate,
        r.status, `"${(r.notes || '').replace(/"/g, '""')}"`
      ].join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="stockos_sales_export.csv"');
    res.send(csv);
  } catch (err) { next(err); }
});

module.exports = router;
