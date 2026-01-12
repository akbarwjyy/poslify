/**
 * Inventory Routes
 * RESTful API endpoints for inventory management
 */
const express = require('express');
const inventoryController = require('./inventory.controller');
const { authenticate } = require('../../core/middleware/auth.middleware');
const { authorize } = require('../../core/middleware/authorize.middleware');
const { validate } = require('../../core/middleware/validate.middleware');
const {
  createInventorySchema,
  listInventorySchema,
  getInventorySchema,
  updateInventorySchema,
  addStockSchema,
  adjustStockSchema,
} = require('./inventory.validation');

const router = express.Router();

/**
 * @swagger
 * /api/inventories:
 *   post:
 *     summary: Add product to store inventory
 *     tags: [Inventory]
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
 *               - productId
 *             properties:
 *               storeId:
 *                 type: string
 *                 format: uuid
 *               productId:
 *                 type: string
 *                 format: uuid
 *               quantity:
 *                 type: integer
 *                 default: 0
 *               alertLimit:
 *                 type: integer
 *                 default: 10
 *     responses:
 *       201:
 *         description: Inventory created successfully
 *       400:
 *         description: Validation error or inventory already exists
 */
router.post(
  '/',
  authenticate,
  authorize('OWNER', 'ADMIN'),
  validate(createInventorySchema),
  inventoryController.createInventory
);

/**
 * @swagger
 * /api/inventories:
 *   get:
 *     summary: List inventory for a store
 *     tags: [Inventory]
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
 *         name: lowStock
 *         schema:
 *           type: boolean
 *         description: Filter only low stock items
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
 *         description: List of inventory items
 */
router.get(
  '/',
  authenticate,
  authorize('OWNER', 'ADMIN', 'CASHIER'),
  validate(listInventorySchema),
  inventoryController.listInventory
);

/**
 * @swagger
 * /api/inventories/{id}:
 *   get:
 *     summary: Get inventory by ID
 *     tags: [Inventory]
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
 *         description: Inventory details with recent stock movements
 *       404:
 *         description: Inventory not found
 */
router.get(
  '/:id',
  authenticate,
  authorize('OWNER', 'ADMIN', 'CASHIER'),
  validate(getInventorySchema),
  inventoryController.getInventoryById
);

/**
 * @swagger
 * /api/inventories/{id}:
 *   patch:
 *     summary: Update inventory settings (alert limit)
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               alertLimit:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Inventory updated
 *       404:
 *         description: Inventory not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize('OWNER', 'ADMIN'),
  validate(updateInventorySchema),
  inventoryController.updateInventory
);

/**
 * @swagger
 * /api/inventories/{id}/add-stock:
 *   post:
 *     summary: Add stock to inventory
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - quantity
 *             properties:
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *               reason:
 *                 type: string
 *                 default: Stock replenishment
 *     responses:
 *       200:
 *         description: Stock added successfully
 *       404:
 *         description: Inventory not found
 */
router.post(
  '/:id/add-stock',
  authenticate,
  authorize('OWNER', 'ADMIN'),
  validate(addStockSchema),
  inventoryController.addStock
);

/**
 * @swagger
 * /api/inventories/{id}/adjust-stock:
 *   post:
 *     summary: Adjust stock (for corrections)
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - quantity
 *               - reason
 *             properties:
 *               quantity:
 *                 type: integer
 *                 description: Can be positive or negative
 *               reason:
 *                 type: string
 *                 description: Required reason for adjustment
 *     responses:
 *       200:
 *         description: Stock adjusted successfully
 *       400:
 *         description: Invalid adjustment (would result in negative stock)
 *       404:
 *         description: Inventory not found
 */
router.post(
  '/:id/adjust-stock',
  authenticate,
  authorize('OWNER', 'ADMIN'),
  validate(adjustStockSchema),
  inventoryController.adjustStock
);

module.exports = router;
