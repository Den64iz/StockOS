const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/products — list with filters + pagination
router.get('/', (req, res, next) => {
  try {
    const { status, tipi, cinsi, uretici, model, page = 1, limit = 50 } = req.query;
    const conditions = [];
    const params = {};

    if (status) { conditions.push('status = @status'); params.status = status; }
    if (tipi) { conditions.push('tipi = @tipi'); params.tipi = tipi; }
    if (cinsi) { conditions.push('cinsi = @cinsi'); params.cinsi = cinsi; }
    if (uretici) { conditions.push('uretici = @uretici'); params.uretici = uretici; }
    if (model) { conditions.push('model LIKE @model'); params.model = `%${model}%`; }

    const whereClause = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const offset = (Number(page) - 1) * Number(limit);

    const total = db.prepare(`SELECT COUNT(*) as total FROM products ${whereClause}`).get(params).total;
    const data = db.prepare(`SELECT * FROM products ${whereClause} ORDER BY created_at DESC LIMIT @limit OFFSET @offset`).all({ ...params, limit: Number(limit), offset });

    res.json({ data, total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / Number(limit)) });
  } catch (err) { next(err); }
});

// GET /api/products/stats
router.get('/stats', (req, res, next) => {
  try {
    const stats = db.prepare('SELECT status, COUNT(*) as count FROM products GROUP BY status').all();
    const total = db.prepare('SELECT COUNT(*) as count FROM products').get().count;
    res.json({ stats, total });
  } catch (err) { next(err); }
});

// GET /api/products/filters
router.get('/filters', (req, res, next) => {
  try {
    const filters = {
      tipi: db.prepare("SELECT DISTINCT tipi FROM products WHERE tipi IS NOT NULL AND tipi != ''").all().map(r => r.tipi),
      cinsi: db.prepare("SELECT DISTINCT cinsi FROM products WHERE cinsi IS NOT NULL AND cinsi != ''").all().map(r => r.cinsi),
      uretici: db.prepare("SELECT DISTINCT uretici FROM products WHERE uretici IS NOT NULL AND uretici != ''").all().map(r => r.uretici),
      model: db.prepare("SELECT DISTINCT model FROM products WHERE model IS NOT NULL AND model != ''").all().map(r => r.model),
    };
    res.json(filters);
  } catch (err) { next(err); }
});

// GET /api/products/barcode/:barcode
router.get('/barcode/:barcode', (req, res, next) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE barcode = ?').get(req.params.barcode);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    // If sold, include sale details
    if (product.status === 'sold') {
      const sale = db.prepare(`
        SELECT s.*, sh.name as shop_name
        FROM sales s LEFT JOIN shops sh ON s.shop_id = sh.id
        WHERE s.product_id = ? AND s.cancelled = 0
        ORDER BY s.sold_at DESC LIMIT 1
      `).get(product.id);
      product.sale = sale;
    }

    res.json(product);
  } catch (err) { next(err); }
});

// GET /api/products/:id
router.get('/:id', (req, res, next) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) { next(err); }
});

// POST /api/products
router.post('/', (req, res, next) => {
  try {
    const { barcode, model, tipi, cinsi, uretici, satis_fiyati, sa_fiyati, satin_alma_tipi, tarih } = req.body;
    if (!barcode) return res.status(400).json({ error: 'Barcode is required' });

    const result = db.prepare(`
      INSERT INTO products (barcode, model, tipi, cinsi, uretici, satis_fiyati, sa_fiyati, satin_alma_tipi, tarih)
      VALUES (@barcode, @model, @tipi, @cinsi, @uretici, @satis_fiyati, @sa_fiyati, @satin_alma_tipi, @tarih)
    `).run({ barcode, model: model || null, tipi: tipi || null, cinsi: cinsi || null, uretici: uretici || null, satis_fiyati: satis_fiyati || null, sa_fiyati: sa_fiyati || null, satin_alma_tipi: satin_alma_tipi || null, tarih: tarih || null });

    res.status(201).json({ id: result.lastInsertRowid });
  } catch (err) {
    if (err.message.includes('UNIQUE constraint')) {
      return res.status(409).json({ error: 'Product with this barcode already exists' });
    }
    next(err);
  }
});

// POST /api/products/bulk
router.post('/bulk', (req, res, next) => {
  try {
    const { products } = req.body;
    if (!Array.isArray(products)) return res.status(400).json({ error: 'products array is required' });

    const insert = db.prepare(`
      INSERT OR IGNORE INTO products (barcode, model, tipi, cinsi, uretici, satis_fiyati, sa_fiyati, satin_alma_tipi, tarih, status)
      VALUES (@barcode, @model, @tipi, @cinsi, @uretici, @satis_fiyati, @sa_fiyati, @satin_alma_tipi, @tarih, 'available')
    `);

    const importMany = db.transaction((items) => {
      let inserted = 0;
      let skipped = 0;
      const errors = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item.barcode) {
          errors.push({ row: i + 1, error: 'Missing barcode' });
          continue;
        }
        try {
          const result = insert.run({
            barcode: String(item.barcode).trim(),
            model: item.model || null,
            tipi: item.tipi || null,
            cinsi: item.cinsi || null,
            uretici: item.uretici || null,
            satis_fiyati: item.satis_fiyati ? Number(item.satis_fiyati) : null,
            sa_fiyati: item.sa_fiyati ? Number(item.sa_fiyati) : null,
            satin_alma_tipi: item.satin_alma_tipi || null,
            tarih: item.tarih || null,
          });
          if (result.changes > 0) inserted++;
          else skipped++;
        } catch (e) {
          errors.push({ row: i + 1, error: e.message });
        }
      }
      return { inserted, skipped, errors };
    });

    const result = importMany(products);
    res.json(result);
  } catch (err) { next(err); }
});

// PUT /api/products/:id
router.put('/:id', (req, res, next) => {
  try {
    const allowed = ['barcode', 'model', 'tipi', 'cinsi', 'uretici', 'satis_fiyati', 'sa_fiyati', 'satin_alma_tipi', 'tarih', 'status'];
    const updates = [];
    const params = { id: req.params.id };

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates.push(`${key} = @${key}`);
        params[key] = req.body[key];
      }
    }

    if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

    db.prepare(`UPDATE products SET ${updates.join(', ')} WHERE id = @id`).run(params);
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    res.json(product);
  } catch (err) { next(err); }
});

// DELETE /api/products/:id
router.delete('/:id', (req, res, next) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const saleCount = db.prepare('SELECT COUNT(*) as count FROM sales WHERE product_id = ? AND cancelled = 0').get(req.params.id).count;
    if (saleCount > 0) {
      return res.status(400).json({ error: 'Cannot delete product with active sales. Cancel the sales first.' });
    }

    db.prepare('DELETE FROM sales WHERE product_id = ?').run(req.params.id);
    db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
