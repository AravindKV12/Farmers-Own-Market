import express from 'express';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken, requireRole('admin'));

router.get('/overview', (req, res) => {
  const users = db
    .prepare(`
      SELECT id, name, email, role, phone, location, farm_name, bio, verified, created_at
      FROM users
      ORDER BY created_at DESC, id DESC
    `)
    .all();

  const farmers = users.filter((u) => u.role === 'farmer');
  const verifiedFarmers = farmers.filter((f) => f.verified === 1).length;
  const pendingFarmers = farmers.filter((f) => f.verified === 0).length;

  const orders = db
    .prepare(`
      SELECT
        o.*,
        COALESCE(p.utr_number, '') AS utr_number,
        u.name AS customer_name,
        u.email AS customer_email
      FROM orders o
      JOIN users u ON o.customer_id = u.id
      LEFT JOIN payments p ON p.transaction_id = o.transaction_id
      ORDER BY o.created_at DESC, o.id DESC
    `)
    .all();

  const getItemsStmt = db.prepare(`
    SELECT oi.*, u.name AS farmer_name, u.farm_name
    FROM order_items oi
    JOIN users u ON oi.farmer_id = u.id
    WHERE oi.order_id = ?
  `);

  const hydratedOrders = orders.map((order) => ({
    ...order,
    items: getItemsStmt.all(order.id),
  }));

  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  const totalRevenue = orders.reduce((sum, order) => sum + order.total_amount, 0);

  res.json({
    stats: {
      totalUsers: users.length,
      totalFarmers: farmers.length,
      verifiedFarmers,
      pendingFarmers,
      totalOrders: orders.length,
      totalProducts: productCount,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
    },
    farmers,
    users,
    orders: hydratedOrders,
  });
});

router.patch('/farmers/:id/verify', (req, res) => {
  const farmerId = Number(req.params.id);
  const farmer = db
    .prepare("SELECT id, name, email, role, farm_name, location, verified FROM users WHERE id = ? AND role = 'farmer'")
    .get(farmerId);

  if (!farmer) {
    return res.status(404).json({ error: 'Farmer account not found.' });
  }

  const nextVerified = typeof req.body.verified === 'boolean'
    ? (req.body.verified ? 1 : 0)
    : (farmer.verified ? 0 : 1);

  db.prepare('UPDATE users SET verified = ? WHERE id = ?').run(nextVerified, farmerId);

  const updated = db
    .prepare('SELECT id, name, email, role, phone, location, farm_name, bio, verified, created_at FROM users WHERE id = ?')
    .get(farmerId);

  res.json({ farmer: updated });
});

export default router;
