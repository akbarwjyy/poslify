/**
 * Order Routes
 * Following context.md: RESTful API endpoints for order management
 */
const express = require('express');
const orderController = require('./order.controller');
const { authenticate } = require('../../core/middleware/auth.middleware');
const { authorize } = require('../../core/middleware/authorize.middleware');
const { validate } = require('../../core/middleware/validate.middleware');
const {
  createOrderSchema,
  getOrderSchema,
  listOrdersSchema,
  payOrderSchema,
  cancelOrderSchema,
} = require('./order.validation');

const router = express.Router();

/**
 * @swagger
 * /api/orders:
 *   post:
 *     summary: Create a new order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - storeId
 *               - items
 *             properties:
 *               storeId:
 *                 type: string
 *                 format: uuid
 *               idempotencyKey:
 *                 type: string
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     productId:
 *                       type: string
 *                       format: uuid
 *                     quantity:
 *                       type: integer
 *                       minimum: 1
 *     responses:
 *       201:
 *         description: Order created successfully
 *       400:
 *         description: Validation error or insufficient stock
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/',
  authenticate,
  authorize('OWNER', 'ADMIN', 'CASHIER'),
  validate(createOrderSchema),
  orderController.createOrder
);

/**
 * @swagger
 * /api/orders:
 *   get:
 *     summary: List orders with pagination
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: storeId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, PAID, CANCELLED]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: List of orders
 */
router.get(
  '/',
  authenticate,
  authorize('OWNER', 'ADMIN', 'CASHIER'),
  validate(listOrdersSchema),
  orderController.listOrders
);

/**
 * @swagger
 * /api/orders/{id}:
 *   get:
 *     summary: Get order by ID
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: storeId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Order details
 *       404:
 *         description: Order not found
 */
router.get(
  '/:id',
  authenticate,
  authorize('OWNER', 'ADMIN', 'CASHIER'),
  validate(getOrderSchema),
  orderController.getOrderById
);

/**
 * @swagger
 * /api/orders/{id}/pay:
 *   patch:
 *     summary: Mark order as paid (triggers inventory deduction)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Order marked as paid
 *       400:
 *         description: Invalid order status
 *       404:
 *         description: Order not found
 */
router.patch(
  '/:id/pay',
  authenticate,
  authorize('OWNER', 'ADMIN', 'CASHIER'),
  validate(payOrderSchema),
  orderController.payOrder
);

/**
 * @swagger
 * /api/orders/{id}:
 *   delete:
 *     summary: Cancel order (restores inventory if already paid)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Order cancelled
 *       400:
 *         description: Order already cancelled
 *       404:
 *         description: Order not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize('OWNER', 'ADMIN'),
  validate(cancelOrderSchema),
  orderController.cancelOrder
);

module.exports = router;
