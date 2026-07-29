const express = require('express');
const router = express.Router();
const store = require('../data/store');

// Cart is identified by an x-session-id header (falls back to a shared
// "guest" cart if none is supplied, so GET /cart always works out of the box).
function sessionIdFrom(req) {
  return req.header('x-session-id') || req.query.sessionId || 'guest';
}

function cartResponse(cart) {
  const items = cart.items.map((item) => {
    const product = store.products.find((p) => p.id === item.productId);
    return {
      productId: item.productId,
      quantity: item.quantity,
      price: product ? product.price : item.price,
      name: product ? product.name : undefined,
      subtotal: (product ? product.price : item.price) * item.quantity,
    };
  });
  const total = items.reduce((sum, i) => sum + i.subtotal, 0);
  return { id: cart.id, items, total: Number(total.toFixed(2)) };
}

// Helper: add item logic
function addItemToCart(req, res) {
  const { productId, quantity } = req.body || {};
  const qty = quantity === undefined ? 1 : Number(quantity);

  if (!productId || isNaN(Number(productId))) {
    return res.status(400).json({ error: 'productId is required' });
  }
  if (isNaN(qty) || qty <= 0) {
    return res.status(400).json({ error: 'quantity must be a positive number' });
  }

  const product = store.products.find((p) => p.id === Number(productId));
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (product.stock < qty) {
    return res.status(409).json({ error: 'Insufficient stock' });
  }

  const cart = store.getOrCreateCart(sessionIdFrom(req));
  const existing = cart.items.find((i) => i.productId === product.id);
  if (existing) {
    existing.quantity += qty;
  } else {
    cart.items.push({ productId: product.id, quantity: qty, price: product.price });
  }

  res.status(201).json(cartResponse(cart));
}

// Helper: remove item logic
function removeItemFromCart(req, res) {
  const productId = Number(req.params.productId);
  const cart = store.getOrCreateCart(sessionIdFrom(req));
  const before = cart.items.length;
  cart.items = cart.items.filter((i) => i.productId !== productId);
  if (cart.items.length === before) {
    return res.status(404).json({ error: 'Item not in cart' });
  }
  res.status(200).json(cartResponse(cart));
}

// ---------- Module 2: Shopping Cart ----------

// GET /cart — view cart
router.get('/', (req, res) => {
  const cart = store.getOrCreateCart(sessionIdFrom(req));
  res.status(200).json(cartResponse(cart));
});

// POST /cart — add item to cart { productId, quantity }
router.post('/', addItemToCart);

// POST /cart/items — add item to cart (alternative endpoint)
router.post('/items', addItemToCart);

// PUT /cart/:productId — update item quantity { quantity }
router.put('/:productId', (req, res) => {
  const productId = Number(req.params.productId);
  const { quantity } = req.body || {};
  if (quantity === undefined || isNaN(Number(quantity)) || Number(quantity) < 0) {
    return res.status(400).json({ error: 'quantity must be a non-negative number' });
  }

  const cart = store.getOrCreateCart(sessionIdFrom(req));
  const item = cart.items.find((i) => i.productId === productId);
  if (!item) return res.status(404).json({ error: 'Item not in cart' });

  if (Number(quantity) === 0) {
    cart.items = cart.items.filter((i) => i.productId !== productId);
  } else {
    item.quantity = Number(quantity);
  }
  res.status(200).json(cartResponse(cart));
});

// PUT /cart/items/:productId — update item quantity (alternative endpoint)
router.put('/items/:productId', (req, res) => {
  const productId = Number(req.params.productId);
  const { quantity } = req.body || {};
  if (quantity === undefined || isNaN(Number(quantity)) || Number(quantity) < 0) {
    return res.status(400).json({ error: 'quantity must be a non-negative number' });
  }

  const cart = store.getOrCreateCart(sessionIdFrom(req));
  const item = cart.items.find((i) => i.productId === productId);
  if (!item) return res.status(404).json({ error: 'Item not in cart' });

  if (Number(quantity) === 0) {
    cart.items = cart.items.filter((i) => i.productId !== productId);
  } else {
    item.quantity = Number(quantity);
  }
  res.status(200).json(cartResponse(cart));
});

// DELETE /cart/:productId — remove item from cart
router.delete('/:productId', removeItemFromCart);

// DELETE /cart/items/:productId — remove item from cart (alternative endpoint)
router.delete('/items/:productId', removeItemFromCart);

// DELETE /cart — clear entire cart
router.delete('/', (req, res) => {
  const cart = store.getOrCreateCart(sessionIdFrom(req));
  cart.items = [];
  res.status(200).json(cartResponse(cart));
});

module.exports = router;
module.exports.sessionIdFrom = sessionIdFrom;
module.exports.cartResponse = cartResponse;
