const express = require('express');
const router = express.Router();
const store = require('../data/store');
const { requireAuth } = require('../middleware/auth');

function getSet(userId) {
  if (!store.wishlists[userId]) store.wishlists[userId] = new Set();
  return store.wishlists[userId];
}

// ---------- Module 9: Wishlist ----------
// GET /wishlist
router.get('/', requireAuth, (req, res) => {
  const ids = [...getSet(req.user.id)];
  const items = ids
    .map((id) => store.products.find((p) => p.id === id))
    .filter(Boolean);
  res.status(200).json({ items });
});

// POST /wishlist  { productId }
router.post('/', requireAuth, (req, res) => {
  const { productId } = req.body || {};
  const id = Number(productId);
  const product = store.products.find((p) => p.id === id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  getSet(req.user.id).add(id);
  res.status(201).json({ added: id });
});

// DELETE /wishlist/:productId
router.delete('/:productId', requireAuth, (req, res) => {
  const id = Number(req.params.productId);
  const set = getSet(req.user.id);
  if (!set.has(id)) return res.status(404).json({ error: 'Item not in wishlist' });
  set.delete(id);
  res.status(200).json({ removed: id });
});

module.exports = router;
