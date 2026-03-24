const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/shops
router.get('/', (req, res, next) => {
  try {
    const shops = db.prepare('SELECT * FROM shops ORDER BY id').all();
    res.json(shops);
  } catch (err) { next(err); }
});

// POST /api/shops
router.post('/', (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Shop name is required' });

    const result = db.prepare('INSERT INTO shops (name) VALUES (?)').run(name.trim());
    res.status(201).json({ id: result.lastInsertRowid, name: name.trim() });
  } catch (err) { next(err); }
});

// PUT /api/shops/:id
router.put('/:id', (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Shop name is required' });

    const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(req.params.id);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    db.prepare('UPDATE shops SET name = ? WHERE id = ?').run(name.trim(), req.params.id);
    res.json({ id: Number(req.params.id), name: name.trim() });
  } catch (err) { next(err); }
});

// DELETE /api/shops/:id
router.delete('/:id', (req, res, next) => {
  try {
    const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(req.params.id);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const salesCount = db.prepare('SELECT COUNT(*) as count FROM sales WHERE shop_id = ?').get(req.params.id).count;
    if (salesCount > 0) {
      return res.status(400).json({ error: `Cannot delete shop with ${salesCount} existing sales records` });
    }

    db.prepare('DELETE FROM shops WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
