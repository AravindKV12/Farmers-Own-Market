import express from 'express';
import db from '../db.js';
import { ORDER_STATUSES, PAYMENT_METHODS } from '../constants.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

function attachItemsToOrders(orders) {
  if (orders.length === 0) return [];

  const getItemsStmt = db.prepare(`
    SELECT
      oi.id,
      oi.order_id,
      oi.product_id,
      oi.farmer_id,
      oi.product_name,
      oi.quantity_kg,
      oi.price_per_kg,
      u.name AS farmer_name,
      u.farm_name,
      u.location AS farmer_location
    FROM order_items oi
    JOIN users u ON oi.farmer_id = u.id
    WHERE oi.order_id = ?
  `);

  return orders.map((order) => ({
    ...order,
    items: getItemsStmt.all(order.id),
  }));
}

router.post('/', authenticateToken, (req, res) => {
  const { items, delivery_address, payment_method, upi_id = '' } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }
  if (!delivery_address?.trim()) {
    return res.status(400).json({ error: 'Delivery address is required.' });
  }
  if (!PAYMENT_METHODS.includes(payment_method)) {
    return res.status(400).json({ error: 'Payment method must be UPI or COD.' });
  }
  if (payment_method === 'UPI' && !upi_id?.trim()) {
    return res.status(400).json({ error: 'Please enter a valid UPI ID (e.g. name@upi).' });
  }

  try {
    const createdOrderIds = db.transaction(() => {
      const getProduct = db.prepare('SELECT * FROM products WHERE id = ?');
      const deductStock = db.prepare('UPDATE products SET stock_kg = stock_kg - ? WHERE id = ?');
      const insertOrder = db.prepare(`
        INSERT INTO orders (customer_id, total_amount, payment_method, upi_id, delivery_address, status)
        VALUES (?, ?, ?, ?, ?, 'Order Placed')
      `);
      const insertOrderItem = db.prepare(`
        INSERT INTO order_items (order_id, product_id, farmer_id, product_name, quantity_kg, price_per_kg)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      // Group cart items by farmer so each farmer independently tracks fulfillment
      const itemsByFarmer = new Map();

      for (const item of items) {
        const productId = Number(item.product_id);
        const qty = Number(item.quantity_kg);

        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error('Item quantity must be greater than zero.');
        }

        const product = getProduct.get(productId);
        if (!product) {
          throw new Error(`Product #${productId} is no longer available.`);
        }
        if (product.stock_kg < qty) {
          throw new Error(
            `Only ${product.stock_kg} kg of ${product.name} left in stock.`
          );
        }

        deductStock.run(qty, product.id);

        if (!itemsByFarmer.has(product.farmer_id)) {
          itemsByFarmer.set(product.farmer_id, []);
        }
        itemsByFarmer.get(product.farmer_id).push({
          product_id: product.id,
          farmer_id: product.farmer_id,
          product_name: product.name,
          quantity_kg: Math.round(qty * 100) / 100,
          price_per_kg: product.price_per_kg,
        });
      }

      const orderIds = [];
      for (const [, farmerItems] of itemsByFarmer.entries()) {
        const total = farmerItems.reduce(
          (sum, it) => sum + it.quantity_kg * it.price_per_kg,
          0
        );
        const roundedTotal = Math.round(total * 100) / 100;

        const orderInfo = insertOrder.run(
          req.user.id,
          roundedTotal,
          payment_method,
          payment_method === 'UPI' ? upi_id.trim() : '',
          delivery_address.trim()
        );

        for (const it of farmerItems) {
          insertOrderItem.run(
            orderInfo.lastInsertRowid,
            it.product_id,
            it.farmer_id,
            it.product_name,
            it.quantity_kg,
            it.price_per_kg
          );
        }
        orderIds.push(Number(orderInfo.lastInsertRowid));
      }

      return orderIds;
    })();

    const placeholders = createdOrderIds.map(() => '?').join(',');
    const orders = db
      .prepare(`SELECT * FROM orders WHERE id IN (${placeholders}) ORDER BY id DESC`)
      .all(...createdOrderIds);

    res.status(201).json({ orders: attachItemsToOrders(orders) });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not place order.' });
  }
});

router.get('/my', authenticateToken, (req, res) => {
  const orders = db
    .prepare(`
      SELECT o.*, COALESCE(p.utr_number, '') AS utr_number
      FROM orders o
      LEFT JOIN payments p ON p.transaction_id = o.transaction_id
      WHERE o.customer_id = ?
      ORDER BY o.created_at DESC, o.id DESC
    `)
    .all(req.user.id);

  res.json({ orders: attachItemsToOrders(orders) });
});

router.get('/farmer', authenticateToken, requireRole('farmer'), (req, res) => {
  const orders = db
    .prepare(`
      SELECT DISTINCT
        o.*,
        COALESCE(p.utr_number, '') AS utr_number,
        u.name AS customer_name,
        u.email AS customer_email,
        u.phone AS customer_phone
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      JOIN users u ON o.customer_id = u.id
      LEFT JOIN payments p ON p.transaction_id = o.transaction_id
      WHERE oi.farmer_id = ?
      ORDER BY o.created_at DESC, o.id DESC
    `)
    .all(req.user.id);

  res.json({ orders: attachItemsToOrders(orders) });
});

router.patch('/:id/status', authenticateToken, requireRole('farmer', 'admin'), (req, res) => {
  const orderId = Number(req.params.id);
  const { status } = req.body;

  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Allowed values: ${ORDER_STATUSES.join(', ')}.`,
    });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  if (req.user.role === 'farmer') {
    const ownsItem = db
      .prepare('SELECT 1 FROM order_items WHERE order_id = ? AND farmer_id = ? LIMIT 1')
      .get(orderId, req.user.id);

    if (!ownsItem) {
      return res.status(403).json({ error: 'You cannot update orders from other farms.' });
    }
  }

  db.prepare(`
    UPDATE orders
    SET status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(status, orderId);

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  res.json({ order: attachItemsToOrders([updated])[0] });
});

export default router;
