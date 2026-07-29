const express = require('express');
const router = express.Router();
const store = require('../data/store');

// ---------- Module 10: Admin Dashboard / Reporting ----------
// GET /admin/stats
router.get('/stats', (req, res) => {
  const totalRevenue = Number(
    store.orders.reduce((sum, o) => sum + o.total, 0).toFixed(2)
  );
  const lowStock = store.products.filter((p) => p.stock < 10);

  res.status(200).json({
    productCount: store.products.length,
    orderCount: store.orders.length,
    totalRevenue,
    userCount: store.users.length,
    lowStockProducts: lowStock.map((p) => ({ id: p.id, name: p.name, stock: p.stock })),
  });
});

// GET /admin/orders  (all orders, unfiltered — admin view)
router.get('/orders', (req, res) => {
  res.status(200).json(store.orders);
});

module.exports = router;
