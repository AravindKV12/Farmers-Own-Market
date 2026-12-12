import express from 'express';
import db from '../db.js';

const router = express.Router();

router.get('/:id', (req, res) => {
  const farmerId = Number(req.params.id);
  const farmer = db
    .prepare(`
      SELECT id, name, email, role, phone, location, farm_name, bio, verified, created_at
      FROM users
      WHERE id = ? AND role = 'farmer'
    `)
    .get(farmerId);

  if (!farmer) {
    return res.status(404).json({ error: 'Farmer not found.' });
  }

  const products = db
    .prepare(`
      SELECT
        p.id,
        p.farmer_id,
        p.name,
        p.category,
        p.price_per_kg,
        p.stock_kg,
        p.harvest_date,
        p.is_organic,
        p.image_url,
        p.description,
        p.created_at,
        u.name AS farmer_name,
        u.farm_name,
        u.location AS farmer_location,
        u.verified AS farmer_verified
      FROM products p
      JOIN users u ON p.farmer_id = u.id
      WHERE p.farmer_id = ?
      ORDER BY p.created_at DESC, p.id DESC
    `)
    .all(farmerId);

  res.json({ farmer, products });
});

export default router;
