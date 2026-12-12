import express from 'express';
import db from '../db.js';
import { PAYMENT_METHODS } from '../constants.js';
import { authenticateToken } from '../middleware/auth.js';
import {
  processGatewayPayment,
  tokenizePaymentMethod,
  verifyPendingGatewayPayment,
} from '../services/paymentGateway.js';

const router = express.Router();

const SAFE_METHOD_COLUMNS = `
  id, user_id, method_type, holder_name, brand, masked_identifier,
  last4, expiry_month, expiry_year, is_default, created_at
`;

function buildReceipt({
  transactionId,
  gatewayReference,
  status,
  amount,
  methodType,
  maskedIdentifier,
  deliveryAddress,
  customer,
  orderIds,
  items,
  failureReason = '',
  timestamp = new Date().toISOString(),
}) {
  return {
    transaction_id: transactionId,
    gateway_reference: gatewayReference,
    gateway_mode: 'SANDBOX_TEST_MODE',
    status,
    amount,
    currency: 'INR',
    method_type: methodType,
    masked_identifier: maskedIdentifier,
    customer_name: customer.name,
    customer_email: customer.email,
    delivery_address: deliveryAddress,
    order_ids: orderIds,
    items,
    failure_reason: failureReason,
    issued_at: timestamp,
  };
}

function attachItemsToOrders(orders) {
  if (orders.length === 0) return [];
  const getItemsStmt = db.prepare(`
    SELECT
      oi.id, oi.order_id, oi.product_id, oi.farmer_id,
      oi.product_name, oi.quantity_kg, oi.price_per_kg,
      u.name AS farmer_name, u.farm_name, u.location AS farmer_location
    FROM order_items oi
    JOIN users u ON oi.farmer_id = u.id
    WHERE oi.order_id = ?
  `);
  return orders.map((order) => ({
    ...order,
    items: getItemsStmt.all(order.id),
  }));
}

router.use(authenticateToken);

// List user's saved (tokenized/masked) payment methods
router.get('/methods', (req, res) => {
  const methods = db
    .prepare(
      `SELECT ${SAFE_METHOD_COLUMNS} FROM payment_methods WHERE user_id = ? ORDER BY is_default DESC, id DESC`
    )
    .all(req.user.id);

  res.json({ methods });
});

// Add & tokenize a new payment method (UPI, DEBIT_CARD, CREDIT_CARD)
router.post('/methods', (req, res) => {
  const { error, tokenized } = tokenizePaymentMethod(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const existingCount = db
    .prepare('SELECT COUNT(*) AS count FROM payment_methods WHERE user_id = ?')
    .get(req.user.id).count;

  const setAsDefault = req.body.is_default === true || existingCount === 0 ? 1 : 0;

  const created = db.transaction(() => {
    if (setAsDefault === 1) {
      db.prepare('UPDATE payment_methods SET is_default = 0 WHERE user_id = ?').run(req.user.id);
    }

    const info = db
      .prepare(`
        INSERT INTO payment_methods (
          user_id, method_type, gateway_token, holder_name, brand,
          masked_identifier, last4, expiry_month, expiry_year, is_default
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        req.user.id,
        tokenized.methodType,
        tokenized.gatewayToken,
        tokenized.holderName,
        tokenized.brand,
        tokenized.maskedIdentifier,
        tokenized.last4,
        tokenized.expiryMonth,
        tokenized.expiryYear,
        setAsDefault
      );

    return db
      .prepare(`SELECT ${SAFE_METHOD_COLUMNS} FROM payment_methods WHERE id = ?`)
      .get(info.lastInsertRowid);
  })();

  res.status(201).json({ method: created });
});

// Set a saved payment method as default
router.patch('/methods/:id/default', (req, res) => {
  const methodId = Number(req.params.id);
  const existing = db
    .prepare('SELECT id FROM payment_methods WHERE id = ? AND user_id = ?')
    .get(methodId, req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Saved payment method not found.' });
  }

  db.transaction(() => {
    db.prepare('UPDATE payment_methods SET is_default = 0 WHERE user_id = ?').run(req.user.id);
    db.prepare('UPDATE payment_methods SET is_default = 1 WHERE id = ?').run(methodId);
  })();

  const updated = db
    .prepare(`SELECT ${SAFE_METHOD_COLUMNS} FROM payment_methods WHERE id = ?`)
    .get(methodId);

  res.json({ method: updated });
});

// Delete a saved payment method
router.delete('/methods/:id', (req, res) => {
  const methodId = Number(req.params.id);
  const existing = db
    .prepare('SELECT id, is_default FROM payment_methods WHERE id = ? AND user_id = ?')
    .get(methodId, req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Saved payment method not found.' });
  }

  db.transaction(() => {
    db.prepare('DELETE FROM payment_methods WHERE id = ?').run(methodId);
    if (existing.is_default === 1) {
      const next = db
        .prepare('SELECT id FROM payment_methods WHERE user_id = ? ORDER BY id DESC LIMIT 1')
        .get(req.user.id);
      if (next) {
        db.prepare('UPDATE payment_methods SET is_default = 1 WHERE id = ?').run(next.id);
      }
    }
  })();

  res.json({ message: 'Payment method removed.' });
});

// Process checkout securely through the payment gateway
router.post('/checkout', (req, res) => {
  const {
    items,
    delivery_address,
    payment_method,
    payment_method_id,
    new_payment,
    save_method = false,
    confirmed = false,
    simulation_mode = 'auto',
  } = req.body;

  if (!confirmed) {
    return res.status(400).json({
      error: 'Explicit payment confirmation is required before processing.',
    });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }
  if (!delivery_address?.trim()) {
    return res.status(400).json({ error: 'Delivery address is required.' });
  }
  if (!PAYMENT_METHODS.includes(payment_method)) {
    return res.status(400).json({
      error: `Payment method must be one of: ${PAYMENT_METHODS.join(', ')}.`,
    });
  }

  // 1. Validate cart items & compute authoritative amount from DB
  const getProduct = db.prepare(`
    SELECT p.*, u.name AS farmer_name, u.farm_name
    FROM products p
    JOIN users u ON p.farmer_id = u.id
    WHERE p.id = ?
  `);

  const lineItems = [];
  let totalAmount = 0;

  for (const item of items) {
    const productId = Number(item.product_id);
    const qty = Number(item.quantity_kg);

    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Item quantity must be greater than zero.' });
    }

    const product = getProduct.get(productId);
    if (!product) {
      return res.status(400).json({ error: `Product #${productId} is no longer available.` });
    }
    if (product.stock_kg < qty) {
      return res.status(400).json({
        error: `Only ${product.stock_kg} kg of ${product.name} left in stock.`,
      });
    }

    const roundedQty = Math.round(qty * 100) / 100;
    const lineTotal = Math.round(roundedQty * product.price_per_kg * 100) / 100;
    totalAmount += lineTotal;

    lineItems.push({
      product_id: product.id,
      farmer_id: product.farmer_id,
      farmer_name: product.farmer_name,
      farm_name: product.farm_name,
      product_name: product.name,
      quantity_kg: roundedQty,
      price_per_kg: product.price_per_kg,
      line_total: lineTotal,
    });
  }

  totalAmount = Math.round(totalAmount * 100) / 100;

  // 2. Resolve or tokenize the selected payment method (never storing raw PAN/CVV/UPI PIN)
  let resolvedMethodId = null;
  let resolvedMethodType = payment_method;
  let resolvedMaskedIdentifier = 'Cash on Delivery';
  let resolvedGatewayToken = '';
  let resolvedUpiId = '';

  if (payment_method !== 'COD') {
    if (payment_method_id) {
      const saved = db
        .prepare('SELECT * FROM payment_methods WHERE id = ? AND user_id = ?')
        .get(Number(payment_method_id), req.user.id);

      if (!saved) {
        return res.status(404).json({ error: 'Selected payment method not found.' });
      }
      if (saved.method_type !== payment_method) {
        return res.status(400).json({ error: 'Selected payment method type mismatch.' });
      }

      resolvedMethodId = saved.id;
      resolvedMethodType = saved.method_type;
      resolvedMaskedIdentifier = saved.masked_identifier;
      resolvedGatewayToken = saved.gateway_token;
      resolvedUpiId = saved.method_type === 'UPI' ? saved.masked_identifier : '';
    } else if (new_payment) {
      const { error, tokenized } = tokenizePaymentMethod({
        ...new_payment,
        method_type: payment_method,
      });
      if (error) {
        return res.status(400).json({ error });
      }

      resolvedMethodType = tokenized.methodType;
      resolvedMaskedIdentifier = tokenized.maskedIdentifier;
      resolvedGatewayToken = tokenized.gatewayToken;
      resolvedUpiId = tokenized.methodType === 'UPI' ? tokenized.maskedIdentifier : '';

      if (save_method) {
        const existingCount = db
          .prepare('SELECT COUNT(*) AS count FROM payment_methods WHERE user_id = ?')
          .get(req.user.id).count;

        const savedInfo = db
          .prepare(`
            INSERT INTO payment_methods (
              user_id, method_type, gateway_token, holder_name, brand,
              masked_identifier, last4, expiry_month, expiry_year, is_default
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            req.user.id,
            tokenized.methodType,
            tokenized.gatewayToken,
            tokenized.holderName,
            tokenized.brand,
            tokenized.maskedIdentifier,
            tokenized.last4,
            tokenized.expiryMonth,
            tokenized.expiryYear,
            existingCount === 0 ? 1 : 0
          );

        resolvedMethodId = Number(savedInfo.lastInsertRowid);
      }
    } else {
      return res.status(400).json({
        error: 'Please select a saved payment method or enter valid payment details.',
      });
    }
  }

  // 3. Process payment through Sandbox Gateway
  const gatewayResult = processGatewayPayment({
    amount: totalAmount,
    methodType: resolvedMethodType,
    maskedIdentifier: resolvedMaskedIdentifier,
    gatewayToken: resolvedGatewayToken,
    simulationMode: simulation_mode,
  });

  if (gatewayResult.status === 'failed') {
    const failedReceipt = buildReceipt({
      transactionId: gatewayResult.transactionId,
      gatewayReference: gatewayResult.gatewayReference,
      status: 'failed',
      amount: totalAmount,
      methodType: resolvedMethodType,
      maskedIdentifier: resolvedMaskedIdentifier,
      deliveryAddress: delivery_address.trim(),
      customer: req.user,
      orderIds: [],
      items: lineItems,
      failureReason: gatewayResult.failureReason,
    });

    db.prepare(`
      INSERT INTO payments (
        transaction_id, gateway_reference, user_id, order_ids_json, payment_method_id,
        method_type, masked_identifier, amount, currency, status, failure_reason, receipt_json
      ) VALUES (?, ?, ?, '[]', ?, ?, ?, ?, 'INR', 'failed', ?, ?)
    `).run(
      gatewayResult.transactionId,
      gatewayResult.gatewayReference,
      req.user.id,
      resolvedMethodId,
      resolvedMethodType,
      resolvedMaskedIdentifier,
      totalAmount,
      gatewayResult.failureReason,
      JSON.stringify(failedReceipt)
    );

    const payment = db
      .prepare('SELECT * FROM payments WHERE transaction_id = ?')
      .get(gatewayResult.transactionId);

    return res.status(402).json({
      error: gatewayResult.failureReason,
      payment,
      receipt: failedReceipt,
    });
  }

  // 4. Persist orders, deduct stock, and store payment receipt atomically
  const orderPaymentStatus = gatewayResult.status === 'success' ? 'paid' : 'pending';

  const result = db.transaction(() => {
    const deductStock = db.prepare('UPDATE products SET stock_kg = stock_kg - ? WHERE id = ?');
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        customer_id, total_amount, payment_method, upi_id, payment_label,
        payment_status, transaction_id, delivery_address, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Order Placed')
    `);
    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, farmer_id, product_name, quantity_kg, price_per_kg)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const itemsByFarmer = new Map();
    for (const item of lineItems) {
      deductStock.run(item.quantity_kg, item.product_id);
      if (!itemsByFarmer.has(item.farmer_id)) {
        itemsByFarmer.set(item.farmer_id, []);
      }
      itemsByFarmer.get(item.farmer_id).push(item);
    }

    const orderIds = [];
    for (const [, farmerItems] of itemsByFarmer.entries()) {
      const farmerTotal =
        Math.round(farmerItems.reduce((sum, it) => sum + it.line_total, 0) * 100) / 100;

      const orderInfo = insertOrder.run(
        req.user.id,
        farmerTotal,
        resolvedMethodType,
        resolvedUpiId,
        resolvedMaskedIdentifier,
        orderPaymentStatus,
        gatewayResult.transactionId,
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

    const receipt = buildReceipt({
      transactionId: gatewayResult.transactionId,
      gatewayReference: gatewayResult.gatewayReference,
      status: gatewayResult.status,
      amount: totalAmount,
      methodType: resolvedMethodType,
      maskedIdentifier: resolvedMaskedIdentifier,
      deliveryAddress: delivery_address.trim(),
      customer: req.user,
      orderIds,
      items: lineItems,
    });

    db.prepare(`
      INSERT INTO payments (
        transaction_id, gateway_reference, user_id, order_ids_json, payment_method_id,
        method_type, masked_identifier, amount, currency, status, failure_reason, receipt_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, '', ?)
    `).run(
      gatewayResult.transactionId,
      gatewayResult.gatewayReference,
      req.user.id,
      JSON.stringify(orderIds),
      resolvedMethodId,
      resolvedMethodType,
      resolvedMaskedIdentifier,
      totalAmount,
      gatewayResult.status,
      JSON.stringify(receipt)
    );

    const placeholders = orderIds.map(() => '?').join(',');
    const orders = db
      .prepare(`SELECT * FROM orders WHERE id IN (${placeholders}) ORDER BY id DESC`)
      .all(...orderIds);

    const payment = db
      .prepare('SELECT * FROM payments WHERE transaction_id = ?')
      .get(gatewayResult.transactionId);

    return {
      payment,
      receipt,
      upi_uri: gatewayResult.upiUri || '',
      orders: attachItemsToOrders(orders),
    };
  })();

  res.status(201).json(result);
});

// Customer submits 12-digit UPI UTR reference (keeps status as pending until Farmer/Admin confirms receipt)
router.post('/:transactionId/submit-utr', (req, res) => {
  const { transactionId } = req.params;
  const cleanUtr = String(req.body?.utr || '').replace(/\s+/g, '');

  const payment = db
    .prepare('SELECT * FROM payments WHERE transaction_id = ?')
    .get(transactionId);

  if (!payment) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }
  if (payment.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (payment.method_type !== 'UPI') {
    return res.status(400).json({ error: 'UTR submission is only for UPI payments.' });
  }
  if (payment.status !== 'pending') {
    return res.status(400).json({ error: `Payment is already ${payment.status}.` });
  }
  if (!/^\d{12}$/.test(cleanUtr)) {
    return res.status(400).json({
      error: 'Please enter a valid 12-digit UPI Transaction / UTR Reference Number from your UPI app.',
    });
  }

  const duplicateUtr = db
    .prepare('SELECT transaction_id FROM payments WHERE TRIM(utr_number) = ? AND id != ?')
    .get(cleanUtr, payment.id);
  if (duplicateUtr) {
    return res.status(409).json({
      error: 'This UTR reference number has already been submitted for another transaction.',
    });
  }

  const receipt = JSON.parse(payment.receipt_json || '{}');
  receipt.utr_number = cleanUtr;
  receipt.utr_submitted_at = new Date().toISOString();

  db.prepare(`
    UPDATE payments
    SET utr_number = ?, receipt_json = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(cleanUtr, JSON.stringify(receipt), payment.id);

  const updated = db.prepare('SELECT * FROM payments WHERE id = ?').get(payment.id);
  res.json({
    message:
      'UTR submitted! Payment remains Pending until verified by the Farmer or Admin.',
    payment: updated,
    receipt,
  });
});

// Verify / resolve a pending gateway payment
router.post('/:transactionId/verify', (req, res) => {
  const { transactionId } = req.params;
  const { outcome = 'success' } = req.body || {};

  const payment = db
    .prepare('SELECT * FROM payments WHERE transaction_id = ?')
    .get(transactionId);

  if (!payment) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }

  const orderIds = JSON.parse(payment.order_ids_json || '[]');
  let farmerOwnsOrder = false;
  if (req.user.role === 'farmer' && orderIds.length > 0) {
    const placeholders = orderIds.map(() => '?').join(',');
    const match = db
      .prepare(
        `SELECT 1 FROM order_items WHERE order_id IN (${placeholders}) AND farmer_id = ? LIMIT 1`
      )
      .get(...orderIds, req.user.id);
    farmerOwnsOrder = Boolean(match);
  }

  if (payment.user_id !== req.user.id && req.user.role !== 'admin' && !farmerOwnsOrder) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  // Prevent customers from self-marking unpaid UPI QR transfers as Paid
  if (payment.method_type === 'UPI' && outcome === 'success' && req.user.role === 'customer') {
    return res.status(403).json({
      error:
        'Unverified UPI payments cannot be self-marked as Paid. Submit your 12-digit UTR number; the Farmer or Admin will confirm once the transfer is received.',
    });
  }

  if (payment.status !== 'pending') {
    return res.json({
      payment,
      receipt: JSON.parse(payment.receipt_json || '{}'),
    });
  }

  const verification = verifyPendingGatewayPayment({ outcome });
  const receipt = JSON.parse(payment.receipt_json || '{}');

  receipt.status = verification.status;
  receipt.failure_reason = verification.failureReason;
  receipt.verified_at = new Date().toISOString();

  db.transaction(() => {
    db.prepare(`
      UPDATE payments
      SET status = ?, failure_reason = ?, receipt_json = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(verification.status, verification.failureReason, JSON.stringify(receipt), payment.id);

    if (orderIds.length > 0) {
      const nextOrderPayStatus = verification.status === 'success' ? 'paid' : 'failed';
      const placeholders = orderIds.map(() => '?').join(',');
      db.prepare(`
        UPDATE orders
        SET payment_status = ?, updated_at = datetime('now')
        WHERE id IN (${placeholders})
      `).run(nextOrderPayStatus, ...orderIds);

      // If pending payment ultimately failed, restore stock so inventory stays accurate
      if (verification.status === 'failed') {
        const itemsToRestore = db
          .prepare(`SELECT product_id, quantity_kg FROM order_items WHERE order_id IN (${placeholders})`)
          .all(...orderIds);
        const restoreStmt = db.prepare('UPDATE products SET stock_kg = stock_kg + ? WHERE id = ?');
        for (const it of itemsToRestore) {
          if (it.product_id) {
            restoreStmt.run(it.quantity_kg, it.product_id);
          }
        }
      }
    }
  })();

  const updated = db.prepare('SELECT * FROM payments WHERE id = ?').get(payment.id);
  res.json({ payment: updated, receipt });
});

// Get receipt by transaction ID
router.get('/:transactionId/receipt', (req, res) => {
  const { transactionId } = req.params;
  const payment = db
    .prepare('SELECT * FROM payments WHERE transaction_id = ?')
    .get(transactionId);

  if (!payment) {
    return res.status(404).json({ error: 'Receipt not found.' });
  }
  if (payment.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }

  res.json({
    payment,
    receipt: JSON.parse(payment.receipt_json || '{}'),
  });
});

export default router;
