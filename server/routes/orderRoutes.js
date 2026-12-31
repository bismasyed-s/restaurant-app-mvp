const express = require('express');
const { protect, managerOnly } = require('../middleware/auth');
const { createOrder, getMyOrders, getAllOrders, updateOrderStatus } = require('../controllers/orderController');

const router = express.Router();
router.post('/', protect, createOrder);
router.get('/my', protect, getMyOrders); // Keep existing A2 clients working.
router.get('/mine', protect, getMyOrders); // CS375: owner is read from verified JWT.
router.get('/', protect, managerOnly, getAllOrders);
router.patch('/:id/status', protect, updateOrderStatus);

module.exports = router;
