/**
 * Inventory Controller
 * Request handlers for inventory management
 */
const inventoryService = require('./inventory.service');
const { asyncWrapper } = require('../../core/utils/asyncWrapper');

/**
 * Create inventory (add product to store)
 * POST /api/inventories
 */
const createInventory = asyncWrapper(async (req, res) => {
  const inventory = await inventoryService.createInventory(req.body);

  res.status(201).json({
    success: true,
    data: inventory,
  });
});

/**
 * List inventory for a store
 * GET /api/inventories
 */
const listInventory = asyncWrapper(async (req, res) => {
  const result = await inventoryService.listInventory(req.query);

  res.status(200).json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

/**
 * Get inventory by ID
 * GET /api/inventories/:id
 */
const getInventoryById = asyncWrapper(async (req, res) => {
  const inventory = await inventoryService.getInventoryById(req.params.id);

  res.status(200).json({
    success: true,
    data: inventory,
  });
});

/**
 * Update inventory settings
 * PATCH /api/inventories/:id
 */
const updateInventory = asyncWrapper(async (req, res) => {
  const inventory = await inventoryService.updateInventory(req.params.id, req.body);

  res.status(200).json({
    success: true,
    data: inventory,
  });
});

/**
 * Add stock to inventory
 * POST /api/inventories/:id/add-stock
 */
const addStock = asyncWrapper(async (req, res) => {
  const { quantity, reason } = req.body;
  const inventory = await inventoryService.addStock(req.params.id, quantity, reason);

  res.status(200).json({
    success: true,
    data: inventory,
  });
});

/**
 * Adjust stock (for corrections)
 * POST /api/inventories/:id/adjust-stock
 */
const adjustStock = asyncWrapper(async (req, res) => {
  const { quantity, reason } = req.body;
  const inventory = await inventoryService.adjustStock(req.params.id, quantity, reason);

  res.status(200).json({
    success: true,
    data: inventory,
  });
});

module.exports = {
  createInventory,
  listInventory,
  getInventoryById,
  updateInventory,
  addStock,
  adjustStock,
};
