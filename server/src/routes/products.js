import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import db from '../db.js';
import { CATEGORIES } from '../constants.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

const ALLOWED_IMAGE_MIME = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const PRODUCT_SELECT = `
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
`;

router.get('/', (req, res) => {
  const { search = '', category = '', organic = '', farmerId = '' } = req.query;
  const conditions = [];
  const params = [];

  if (search.trim()) {
    conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(u.name) LIKE ? OR LOWER(u.farm_name) LIKE ?)');
    const term = `%${search.trim().toLowerCase()}%`;
    params.push(term, term, term, term);
  }

  if (category && category !== 'All') {
    conditions.push('p.category = ?');
    params.push(category);
  }

  if (organic === 'true' || organic === '1') {
    conditions.push('p.is_organic = 1');
  }

  if (farmerId) {
    conditions.push('p.farmer_id = ?');
    params.push(Number(farmerId));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const products = db
    .prepare(`${PRODUCT_SELECT} ${whereClause} ORDER BY p.created_at DESC, p.id DESC`)
    .all(...params);

  res.json({ products });
});

router.post('/upload-image', authenticateToken, requireRole('farmer'), (req, res) => {
  const { dataUrl } = req.body || {};
  if (typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'Image file data is required.' });
  }

  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    return res.status(400).json({ error: 'Invalid image format. Upload JPG, PNG, WEBP, or GIF.' });
  }

  const mime = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIME[mime];
  if (!ext) {
    return res.status(400).json({ error: 'Unsupported image type. Use JPG, PNG, WEBP, or GIF.' });
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    return res.status(400).json({ error: 'Image size must be between 1 byte and 5 MB.' });
  }

  fs.mkdirSync(uploadsDir, { recursive: true });
  const filename = `crop-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, filename), buffer);

  res.status(201).json({ image_url: `/uploads/${filename}` });
});

router.get('/:id', (req, res) => {
  const product = db
    .prepare(`${PRODUCT_SELECT} WHERE p.id = ?`)
    .get(Number(req.params.id));

  if (!product) {
    return res.status(404).json({ error: 'Produce item not found.' });
  }

  res.json({ product });
});

function validateProductPayload(body) {
  const { name, category, price_per_kg, stock_kg, harvest_date, is_organic, image_url, description } = body;

  if (!name?.trim()) {
    return { error: 'Crop name is required.' };
  }
  if (!CATEGORIES.includes(category)) {
    return { error: `Category must be one of: ${CATEGORIES.join(', ')}.` };
  }

  const price = Number(price_per_kg);
  const stock = Number(stock_kg);

  if (!Number.isFinite(price) || price <= 0) {
    return { error: 'Price per kg must be greater than 0.' };
  }
  if (!Number.isFinite(stock) || stock < 0) {
    return { error: 'Stock quantity cannot be negative.' };
  }
  if (!harvest_date?.trim()) {
    return { error: 'Harvest date is required.' };
  }

  return {
    data: {
      name: name.trim(),
      category,
      price_per_kg: Math.round(price * 100) / 100,
      stock_kg: Math.round(stock * 100) / 100,
      harvest_date: harvest_date.trim(),
      is_organic: is_organic ? 1 : 0,
      image_url: (image_url || '').trim(),
      description: (description || '').trim(),
    },
  };
}

router.post('/', authenticateToken, requireRole('farmer'), (req, res) => {
  const parsed = validateProductPayload(req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const { data } = parsed;
  const info = db
    .prepare(`
      INSERT INTO products (
        farmer_id, name, category, price_per_kg, stock_kg, harvest_date, is_organic, image_url, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      req.user.id,
      data.name,
      data.category,
      data.price_per_kg,
      data.stock_kg,
      data.harvest_date,
      data.is_organic,
      data.image_url,
      data.description
    );

  const product = db
    .prepare(`${PRODUCT_SELECT} WHERE p.id = ?`)
    .get(info.lastInsertRowid);

  res.status(201).json({ product });
});

router.put('/:id', authenticateToken, requireRole('farmer'), (req, res) => {
  const productId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);

  if (!existing) {
    return res.status(404).json({ error: 'Produce item not found.' });
  }
  if (existing.farmer_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only edit your own crops.' });
  }

  const parsed = validateProductPayload(req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const { data } = parsed;
  db.prepare(`
    UPDATE products
    SET name = ?, category = ?, price_per_kg = ?, stock_kg = ?, harvest_date = ?, is_organic = ?, image_url = ?, description = ?
    WHERE id = ?
  `).run(
    data.name,
    data.category,
    data.price_per_kg,
    data.stock_kg,
    data.harvest_date,
    data.is_organic,
    data.image_url,
    data.description,
    productId
  );

  const product = db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(productId);
  res.json({ product });
});

router.delete('/:id', authenticateToken, requireRole('farmer'), (req, res) => {
  const productId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);

  if (!existing) {
    return res.status(404).json({ error: 'Produce item not found.' });
  }
  if (existing.farmer_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own crops.' });
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(productId);
  res.json({ message: 'Crop removed successfully.' });
});

export default router;
