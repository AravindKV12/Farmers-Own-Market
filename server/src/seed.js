import bcrypt from 'bcryptjs';
import db from './db.js';

export function seedDatabase() {
  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existingUsers.count > 0) {
    seedDemoPaymentRecordsIfEmpty();
    return;
  }

  const demoPasswordHash = bcrypt.hashSync('demo123', 10);

  const runSeed = db.transaction(() => {
    const insertUser = db.prepare(`
      INSERT INTO users (name, username, email, password_hash, role, phone, location, farm_name, bio, verified)
      VALUES (@name, @username, @email, @password_hash, @role, @phone, @location, @farm_name, @bio, @verified)
    `);

    const adminInfo = insertUser.run({
      name: 'Priya Menon',
      username: 'admin',
      email: 'admin@farmersmarket.in',
      password_hash: demoPasswordHash,
      role: 'admin',
      phone: '+91 98450 11000',
      location: 'Bengaluru, Karnataka',
      farm_name: '',
      bio: 'Marketplace Operations & Farmer Verification Lead',
      verified: 1,
    });

    const customerInfo = insertUser.run({
      name: 'Ananya Sharma',
      username: 'ananya',
      email: 'ananya@example.com',
      password_hash: demoPasswordHash,
      role: 'customer',
      phone: '+91 98801 44556',
      location: 'Indiranagar, Bengaluru',
      farm_name: '',
      bio: 'Home cook who loves farm-fresh seasonal produce.',
      verified: 1,
    });

    const farmer1 = insertUser.run({
      name: 'Ramesh Gowda',
      username: 'ramesh',
      email: 'ramesh@greenvalley.in',
      password_hash: demoPasswordHash,
      role: 'farmer',
      phone: '+91 94480 22334',
      location: 'Hassan, Karnataka',
      farm_name: 'Green Valley Natural Farm',
      bio: 'Third-generation farmer cultivating heirloom vegetables, native millets, and A2 dairy on 12 acres using zero-budget natural farming practices.',
      verified: 1,
    });

    const farmer2 = insertUser.run({
      name: 'Lakshmi Narayanan',
      username: 'lakshmi',
      email: 'lakshmi@sunharvest.in',
      password_hash: demoPasswordHash,
      role: 'farmer',
      phone: '+91 98422 77889',
      location: 'Pollachi, Tamil Nadu',
      farm_name: 'SunHarvest Orchards',
      bio: 'Family-run tropical fruit orchard and paddy farm at the foothills of the Western Ghats, harvesting tree-ripened fruits daily.',
      verified: 1,
    });

    const farmer3 = insertUser.run({
      name: 'Vikram Deshmukh',
      username: 'vikram',
      email: 'vikram@deccanorganics.in',
      password_hash: demoPasswordHash,
      role: 'farmer',
      phone: '+91 97654 33221',
      location: 'Nashik, Maharashtra',
      farm_name: 'Deccan Organic Collective',
      bio: 'Smallholder cooperative growing crisp leafy greens, red onions, pomegranates, and stone-milled wheat with drip irrigation.',
      verified: 0,
    });

    const insertProduct = db.prepare(`
      INSERT INTO products (
        farmer_id, name, category, price_per_kg, stock_kg, harvest_date, is_organic, image_url, description
      ) VALUES (
        @farmer_id, @name, @category, @price_per_kg, @stock_kg, @harvest_date, @is_organic, @image_url, @description
      )
    `);

    const products = [
      // Farmer 1 - Ramesh Gowda (4 items)
      {
        farmer_id: farmer1.lastInsertRowid,
        name: 'Heirloom Desi Tomatoes',
        category: 'Vegetables',
        price_per_kg: 48,
        stock_kg: 85,
        harvest_date: '2026-11-29',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80',
        description: 'Vine-ripened tangy desi tomatoes picked early morning for maximum flavor.',
      },
      {
        farmer_id: farmer1.lastInsertRowid,
        name: 'Pearl Millet (Bajra)',
        category: 'Grains',
        price_per_kg: 68,
        stock_kg: 120,
        harvest_date: '2026-11-20',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80',
        description: 'Unpolished sun-dried rainfed pearl millet rich in iron and fiber.',
      },
      {
        farmer_id: farmer1.lastInsertRowid,
        name: 'Fresh Farm Paneer',
        category: 'Dairy',
        price_per_kg: 420,
        stock_kg: 22,
        harvest_date: '2026-11-30',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80',
        description: 'Soft malai paneer prepared daily from grass-fed A2 cow milk without preservatives.',
      },
      {
        farmer_id: farmer1.lastInsertRowid,
        name: 'Sweet Corn Cobs',
        category: 'Vegetables',
        price_per_kg: 55,
        stock_kg: 60,
        harvest_date: '2026-11-28',
        is_organic: 0,
        image_url: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=800&q=80',
        description: 'Tender, juicy golden sweet corn harvested fresh in husk.',
      },

      // Farmer 2 - Lakshmi Narayanan (4 items)
      {
        farmer_id: farmer2.lastInsertRowid,
        name: 'Yelakki Bananas',
        category: 'Fruits',
        price_per_kg: 72,
        stock_kg: 95,
        harvest_date: '2026-11-29',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=800&q=80',
        description: 'Naturally ripened aromatic small bananas, zero carbide used.',
      },
      {
        farmer_id: farmer2.lastInsertRowid,
        name: 'Pink Allahabad Guavas',
        category: 'Fruits',
        price_per_kg: 85,
        stock_kg: 50,
        harvest_date: '2026-11-28',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1536511132770-e5058c7e8c46?auto=format&fit=crop&w=800&q=80',
        description: 'Fragrant, crunchy pink-fleshed guavas packed with vitamin C.',
      },
      {
        farmer_id: farmer2.lastInsertRowid,
        name: 'Aged Sona Masoori Rice',
        category: 'Grains',
        price_per_kg: 78,
        stock_kg: 200,
        harvest_date: '2026-11-15',
        is_organic: 0,
        image_url: 'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=800&q=80',
        description: 'Lightweight, aromatic single-polished Sona Masoori rice aged 10 months.',
      },
      {
        farmer_id: farmer2.lastInsertRowid,
        name: 'Cultured A2 Bilona Ghee',
        category: 'Dairy',
        price_per_kg: 1150,
        stock_kg: 15,
        harvest_date: '2026-11-27',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1610725664285-7c57e6eeac3f?auto=format&fit=crop&w=800&q=80',
        description: 'Slow-churned bilona ghee crafted from whole curd of indigenous Gir cows.',
      },

      // Farmer 3 - Vikram Deshmukh (4 items)
      {
        farmer_id: farmer3.lastInsertRowid,
        name: 'Crisp Baby Spinach (Palak)',
        category: 'Vegetables',
        price_per_kg: 60,
        stock_kg: 40,
        harvest_date: '2026-11-30',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=800&q=80',
        description: 'Tender, dew-fresh organic spinach bunches washed in spring water.',
      },
      {
        farmer_id: farmer3.lastInsertRowid,
        name: 'Nashik Red Onions',
        category: 'Vegetables',
        price_per_kg: 38,
        stock_kg: 160,
        harvest_date: '2026-11-24',
        is_organic: 0,
        image_url: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=800&q=80',
        description: 'Pungent, firm red onions cured naturally under shade for long shelf life.',
      },
      {
        farmer_id: farmer3.lastInsertRowid,
        name: 'Bhagwa Pomegranates',
        category: 'Fruits',
        price_per_kg: 145,
        stock_kg: 55,
        harvest_date: '2026-11-27',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&q=80',
        description: 'Ruby-red sweet arils with soft seeds, grown without synthetic pesticides.',
      },
      {
        farmer_id: farmer3.lastInsertRowid,
        name: 'Khapli Emmer Wheat',
        category: 'Grains',
        price_per_kg: 92,
        stock_kg: 110,
        harvest_date: '2026-11-18',
        is_organic: 1,
        image_url: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=80',
        description: 'Ancient low-gluten Khapli wheat grain ideal for soft, nutty rotis.',
      },
    ];

    const insertedProducts = products.map((product) => ({
      ...product,
      id: Number(insertProduct.run(product).lastInsertRowid),
    }));

    // Seed 2 realistic sample orders for the demo customer
    const insertOrder = db.prepare(`
      INSERT INTO orders (customer_id, total_amount, payment_method, upi_id, delivery_address, status, created_at, updated_at)
      VALUES (@customer_id, @total_amount, @payment_method, @upi_id, @delivery_address, @status, @created_at, @updated_at)
    `);

    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, farmer_id, product_name, quantity_kg, price_per_kg)
      VALUES (@order_id, @product_id, @farmer_id, @product_name, @quantity_kg, @price_per_kg)
    `);

    // Order 1: From Farmer 1 (Ramesh Gowda) - Status: Packed
    const tomato = insertedProducts[0]; // 48 * 2 = 96
    const paneer = insertedProducts[2]; // 420 * 1 = 420
    const order1Total = tomato.price_per_kg * 2 + paneer.price_per_kg * 1;
    const order1 = insertOrder.run({
      customer_id: customerInfo.lastInsertRowid,
      total_amount: order1Total,
      payment_method: 'UPI',
      upi_id: 'ananya@okhdfcbank',
      delivery_address: '42, 12th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
      status: 'Packed',
      created_at: '2026-11-29 09:15:00',
      updated_at: '2026-11-29 14:30:00',
    });

    insertOrderItem.run({
      order_id: order1.lastInsertRowid,
      product_id: tomato.id,
      farmer_id: tomato.farmer_id,
      product_name: tomato.name,
      quantity_kg: 2,
      price_per_kg: tomato.price_per_kg,
    });
    insertOrderItem.run({
      order_id: order1.lastInsertRowid,
      product_id: paneer.id,
      farmer_id: paneer.farmer_id,
      product_name: paneer.name,
      quantity_kg: 1,
      price_per_kg: paneer.price_per_kg,
    });

    // Order 2: From Farmer 2 (Lakshmi Narayanan) - Status: Out for Delivery
    const banana = insertedProducts[4]; // 72 * 2 = 144
    const rice = insertedProducts[6]; // 78 * 5 = 390
    const order2Total = banana.price_per_kg * 2 + rice.price_per_kg * 5;
    const order2 = insertOrder.run({
      customer_id: customerInfo.lastInsertRowid,
      total_amount: order2Total,
      payment_method: 'COD',
      upi_id: '',
      delivery_address: '42, 12th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
      status: 'Out for Delivery',
      created_at: '2026-11-28 17:40:00',
      updated_at: '2026-11-30 08:20:00',
    });

    insertOrderItem.run({
      order_id: order2.lastInsertRowid,
      product_id: banana.id,
      farmer_id: banana.farmer_id,
      product_name: banana.name,
      quantity_kg: 2,
      price_per_kg: banana.price_per_kg,
    });
    insertOrderItem.run({
      order_id: order2.lastInsertRowid,
      product_id: rice.id,
      farmer_id: rice.farmer_id,
      product_name: rice.name,
      quantity_kg: 5,
      price_per_kg: rice.price_per_kg,
    });

    void adminInfo;
  });

  runSeed();
  seedDemoPaymentRecordsIfEmpty();
  console.log('Seeded SQLite database with 3 farmers, 12 produce items, and 2 sample orders.');
}

function seedDemoPaymentRecordsIfEmpty() {
  const customer = db
    .prepare("SELECT id, name, email FROM users WHERE email = 'ananya@example.com'")
    .get();
  if (!customer) return;

  const methodCount = db
    .prepare('SELECT COUNT(*) AS count FROM payment_methods WHERE user_id = ?')
    .get(customer.id).count;

  if (methodCount === 0) {
    const insertMethod = db.prepare(`
      INSERT INTO payment_methods (
        user_id, method_type, gateway_token, holder_name, brand,
        masked_identifier, last4, expiry_month, expiry_year, is_default
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertMethod.run(
      customer.id,
      'UPI',
      'tok_sandbox_seed_upi_ananya',
      'Ananya Sharma',
      'UPI (OKHDFCBANK)',
      'ananya@okhdfcbank',
      '',
      null,
      null,
      1
    );

    insertMethod.run(
      customer.id,
      'DEBIT_CARD',
      'tok_sandbox_seed_visa_4242',
      'Ananya Sharma',
      'Visa Debit',
      'Visa Debit •••• 4242',
      '4242',
      12,
      2028,
      0
    );
  }

  const paymentCount = db.prepare('SELECT COUNT(*) AS count FROM payments').get().count;
  if (paymentCount === 0) {
    const sampleOrders = db
      .prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY id ASC LIMIT 2')
      .all(customer.id);

    const getItems = db.prepare(`
      SELECT oi.*, u.name AS farmer_name, u.farm_name
      FROM order_items oi
      JOIN users u ON oi.farmer_id = u.id
      WHERE oi.order_id = ?
    `);

    const insertPayment = db.prepare(`
      INSERT INTO payments (
        transaction_id, gateway_reference, user_id, order_ids_json, payment_method_id,
        method_type, masked_identifier, amount, currency, status, failure_reason, receipt_json, created_at
      ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 'INR', ?, '', ?, ?)
    `);

    const updateOrderTxn = db.prepare(`
      UPDATE orders SET transaction_id = ?, payment_label = ?, payment_status = ? WHERE id = ?
    `);

    sampleOrders.forEach((order, idx) => {
      const txnId = `TXN-20261129-SEED0${idx + 1}`;
      const gwRef = `gw_pay_sandbox_seed0${idx + 1}`;
      const isCod = order.payment_method === 'COD';
      const maskedLabel = isCod
        ? 'Cash on Delivery'
        : order.upi_id
          ? order.upi_id
          : 'UPI · ananya@okhdfcbank';
      const payStatus = isCod ? 'pending' : 'success';
      const orderPayStatus = isCod ? 'pending' : 'paid';
      const items = getItems.all(order.id).map((it) => ({
        ...it,
        line_total: Math.round(it.quantity_kg * it.price_per_kg * 100) / 100,
      }));

      const receipt = {
        transaction_id: txnId,
        gateway_reference: gwRef,
        gateway_mode: 'SANDBOX_TEST_MODE',
        status: payStatus,
        amount: order.total_amount,
        currency: 'INR',
        method_type: order.payment_method,
        masked_identifier: maskedLabel,
        customer_name: customer.name,
        customer_email: customer.email,
        delivery_address: order.delivery_address,
        order_ids: [order.id],
        items,
        failure_reason: '',
        issued_at: order.created_at,
      };

      insertPayment.run(
        txnId,
        gwRef,
        customer.id,
        JSON.stringify([order.id]),
        order.payment_method,
        maskedLabel,
        order.total_amount,
        payStatus,
        JSON.stringify(receipt),
        order.created_at
      );

      updateOrderTxn.run(txnId, maskedLabel, orderPayStatus, order.id);
    });
  }
}
