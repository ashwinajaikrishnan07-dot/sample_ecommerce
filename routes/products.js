const express = require('express');
const router = express.Router();
const store = require('../data/store');

// ---------- Module 1: Product Catalog (CRUD) ----------
// ---------- Module 6: Search (?q=) merged in here      ----------
// GET /products  (supports ?q=, ?category=, ?minPrice=, ?maxPrice=, ?page=, ?limit=)
router.get('/', (req, res) => {
  let results = [...store.products];
  const { q, category, minPrice, maxPrice, page = 1, limit = 20 } = req.query;

  if (q) {
    const term = String(q).toLowerCase();
    results = results.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term)
    );
  }
  if (category) {
    results = results.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
  }
  if (minPrice) results = results.filter((p) => p.price >= Number(minPrice));
  if (maxPrice) results = results.filter((p) => p.price <= Number(maxPrice));

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, parseInt(limit, 10) || 20);
  const start = (pageNum - 1) * limitNum;
  const paginated = results.slice(start, start + limitNum);

  res.status(200).json({
    data: paginated,
    pagination: { page: pageNum, limit: limitNum, total: results.length },
  });
});

// GET /products/:id
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const product = store.products.find((p) => p.id === id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.status(200).json(product);
});

// POST /products
router.post('/', (req, res) => {
  const { name, description, price, category, stock, sku } = req.body || {};

  if (!name || typeof name !== 'string') {
    return res.status(400).json({ error: 'name is required' });
  }
  if (price === undefined || isNaN(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ error: 'price must be a non-negative number' });
  }
  if (stock !== undefined && (isNaN(Number(stock)) || Number(stock) < 0)) {
    return res.status(400).json({ error: 'stock must be a non-negative number' });
  }

  const product = {
    id: store.getNextProductId(),
    name,
    description: description || '',
    price: Number(price),
    category: category || 'uncategorized',
    stock: stock !== undefined ? Number(stock) : 0,
    sku: sku || `SKU-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  store.products.push(product);
  res.status(201).json(product);
});

// PUT /products/:id
router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const product = store.products.find((p) => p.id === id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const { name, description, price, category, stock, sku } = req.body || {};
  if (price !== undefined && (isNaN(Number(price)) || Number(price) < 0)) {
    return res.status(400).json({ error: 'price must be a non-negative number' });
  }

  if (name !== undefined) product.name = name;
  if (description !== undefined) product.description = description;
  if (price !== undefined) product.price = Number(price);
  if (category !== undefined) product.category = category;
  if (stock !== undefined) product.stock = Number(stock);
  if (sku !== undefined) product.sku = sku;

  res.status(200).json(product);
});

// DELETE /products/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = store.products.findIndex((p) => p.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Product not found' });
  const [removed] = store.products.splice(idx, 1);
  res.status(200).json({ deleted: removed });
});

// ---------- Module 4: Inventory Management ----------
// GET /products/:id/inventory
router.get('/:id/inventory', (req, res) => {
  const id = Number(req.params.id);
  const product = store.products.find((p) => p.id === id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.status(200).json({ productId: id, stock: product.stock });
});

// POST /products/:id/inventory/adjust  { delta: number }  (concurrency-safe)
// Uses a per-product lock so concurrent requests can't race each other
// into a negative or inconsistent stock count (classic lost-update bug).
router.post('/:id/inventory/adjust', async (req, res) => {
  const id = Number(req.params.id);
  const { delta } = req.body || {};
  if (delta === undefined || isNaN(Number(delta))) {
    return res.status(400).json({ error: 'delta must be a number' });
  }

  try {
    const result = await store.withLock(`product:${id}`, async () => {
      const product = store.products.find((p) => p.id === id);
      if (!product) {
        const err = new Error('Product not found');
        err.status = 404;
        throw err;
      }
      const newStock = product.stock + Number(delta);
      if (newStock < 0) {
        const err = new Error('Insufficient stock');
        err.status = 409;
        throw err;
      }
      product.stock = newStock;
      return product;
    });
    res.status(200).json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
