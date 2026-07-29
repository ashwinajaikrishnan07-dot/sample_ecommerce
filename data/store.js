const { v4: uuid } = require('uuid');

// ------------------------------------------------------------------
// In-memory "database". Swap these arrays/objects for real DB calls
// (Mongo/Postgres/etc) later — every route only talks to this module.
// ------------------------------------------------------------------

const products = [
  {
    id: 1,
    name: 'Widget Pro',
    description: 'A high quality widget for all your widget needs.',
    price: 19.99,
    category: 'widgets',
    stock: 100,
    sku: 'WID-001',
    createdAt: new Date().toISOString(),
  },
  {
    id: 2,
    name: 'Gadget Max',
    description: 'The ultimate gadget experience.',
    price: 49.99,
    category: 'gadgets',
    stock: 50,
    sku: 'GAD-001',
    createdAt: new Date().toISOString(),
  },
  {
    id: 3,
    name: 'Widget Mini',
    description: 'A compact widget that fits in your pocket.',
    price: 9.99,
    category: 'widgets',
    stock: 200,
    sku: 'WID-002',
    createdAt: new Date().toISOString(),
  },
];
let nextProductId = 4;

// carts keyed by sessionId (header x-session-id) — one cart per session/user
const carts = {}; // { [sessionId]: { id, items: [{productId, quantity, price}] } }

const orders = []; // { id, sessionId, items, total, status, createdAt, couponCode }
let nextOrderId = 1;

const coupons = [
  { code: 'SAVE10', type: 'percent', value: 10, active: true, minOrder: 0, expiresAt: null, usageLimit: null, timesUsed: 0 },
  { code: 'FLAT5', type: 'flat', value: 5, active: true, minOrder: 20, expiresAt: null, usageLimit: 100, timesUsed: 0 },
  { code: 'EXPIRED', type: 'percent', value: 50, active: true, minOrder: 0, expiresAt: '2020-01-01T00:00:00.000Z', usageLimit: null, timesUsed: 0 },
];

const users = []; // { id, email, passwordHash, name, role }
const reviews = []; // { id, productId, userId, rating, comment, createdAt }
const wishlists = {}; // { [userId]: Set(productId) }

// Simple per-product lock queue to serialize stock mutations and avoid
// lost-update races under concurrent requests (see routes/products.js).
const locks = new Map();
function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  const next = prev.then(fn, fn).finally(() => {
    if (locks.get(key) === next) locks.delete(key);
  });
  locks.set(key, next);
  return next;
}

function getOrCreateCart(sessionId) {
  if (!carts[sessionId]) {
    carts[sessionId] = { id: uuid(), sessionId, items: [] };
  }
  return carts[sessionId];
}

module.exports = {
  products,
  getNextProductId: () => nextProductId++,
  carts,
  getOrCreateCart,
  orders,
  getNextOrderId: () => nextOrderId++,
  coupons,
  users,
  reviews,
  wishlists,
  withLock,
  uuid,
};
