const express = require('express');
const router = express.Router();
const store = require('../data/store');
const { optionalAuth } = require('../middleware/auth');

// ---------- Module 8: Reviews & Ratings ----------
// GET /products/:productId/reviews
router.get('/:productId/reviews', (req, res) => {
  const productId = Number(req.params.productId);
  const product = store.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const productReviews = store.reviews.filter((r) => r.productId === productId);
  const avgRating = productReviews.length
    ? Number((productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(2))
    : null;

  res.status(200).json({ productId, averageRating: avgRating, count: productReviews.length, reviews: productReviews });
});

// POST /products/:productId/reviews  { rating, comment }
router.post('/:productId/reviews', optionalAuth, (req, res) => {
  const productId = Number(req.params.productId);
  const product = store.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const { rating, comment } = req.body || {};
  const numRating = Number(rating);
  if (!numRating || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'rating must be a number between 1 and 5' });
  }

  const review = {
    id: store.uuid(),
    productId,
    userId: req.user ? req.user.id : null,
    rating: numRating,
    comment: comment || '',
    createdAt: new Date().toISOString(),
  };
  store.reviews.push(review);
  res.status(201).json(review);
});

module.exports = router;
