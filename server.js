const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const productsRouter = require('./routes/products');
const cartRouter = require('./routes/cart');
const ordersRouter = require('./routes/orders');
const couponsRouter = require('./routes/coupons');
const authRouter = require('./routes/auth');
const reviewsRouter = require('./routes/reviews');
const wishlistRouter = require('./routes/wishlist');
const adminRouter = require('./routes/admin');

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Health check
app.get('/', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'e-commerce-api' });
});
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

// Module 1: Product Catalog + Module 4: Inventory + Module 6: Search
app.use('/products', productsRouter);
// Module 8: Reviews — nested under /products/:productId/reviews
app.use('/products', reviewsRouter);

// Module 2: Shopping Cart
app.use('/cart', cartRouter);

// Module 3: Order Processing
app.use('/orders', ordersRouter);

// Module 5: Coupons
app.use('/coupons', couponsRouter);

// Module 7: Auth
app.use('/auth', authRouter);

// Module 9: Wishlist
app.use('/wishlist', wishlistRouter);

// Module 10: Admin
app.use('/admin', adminRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Centralized error handler — guarantees JSON errors instead of raw 500 HTML,
// which is what was causing the "Server error (500)" test-run failure.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`E-commerce API listening on port ${PORT}`);
  });
}

module.exports = app;
