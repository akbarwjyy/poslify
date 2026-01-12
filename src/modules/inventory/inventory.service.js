/**
 * Inventory Service
 * Following context.md: NEVER update stock quantity directly without a trace
 * ALWAYS use stock_movements table (Ledger) to record changes
 */
const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');

/**
 * Deduct stock from inventory (creates stock_movement with type=OUT)
 * @param {Object} tx - Prisma transaction client
 * @param {string} storeId - Store ID
 * @param {string} productId - Product ID
 * @param {number} quantity - Quantity to deduct
 * @param {string} referenceId - Order ID for tracking
 * @returns {Promise<Object>} Updated inventory
 */
const deductStock = async (tx, storeId, productId, quantity, referenceId) => {
  // Get current inventory
  const inventory = await tx.inventory.findUnique({
    where: {
      storeId_productId: { storeId, productId },
    },
  });

  if (!inventory) {
    throw AppError.notFound(
      `Inventory not found for product ${productId} in store ${storeId}`,
      'INVENTORY_NOT_FOUND'
    );
  }

  if (inventory.quantity < quantity) {
    throw AppError.badRequest(
      `Insufficient stock for product ${productId}. Available: ${inventory.quantity}, Requested: ${quantity}`,
      'INSUFFICIENT_STOCK'
    );
  }

  // Create stock movement record (Ledger entry)
  await tx.stockMovement.create({
    data: {
      inventoryId: inventory.id,
      type: 'OUT',
      quantity: -quantity, // Negative for outgoing
      reason: 'Order fulfillment',
      referenceId,
    },
  });

  // Update cached quantity in inventory
  const updatedInventory = await tx.inventory.update({
    where: { id: inventory.id },
    data: {
      quantity: { decrement: quantity },
    },
  });

  return updatedInventory;
};

/**
 * Restore stock to inventory (creates stock_movement with type=IN)
 * Used for order cancellation rollback
 * @param {Object} tx - Prisma transaction client
 * @param {string} storeId - Store ID
 * @param {string} productId - Product ID
 * @param {number} quantity - Quantity to restore
 * @param {string} referenceId - Order ID for tracking
 * @returns {Promise<Object>} Updated inventory
 */
const restoreStock = async (tx, storeId, productId, quantity, referenceId) => {
  const inventory = await tx.inventory.findUnique({
    where: {
      storeId_productId: { storeId, productId },
    },
  });

  if (!inventory) {
    throw AppError.notFound(
      `Inventory not found for product ${productId} in store ${storeId}`,
      'INVENTORY_NOT_FOUND'
    );
  }

  // Create stock movement record (Ledger entry)
  await tx.stockMovement.create({
    data: {
      inventoryId: inventory.id,
      type: 'IN',
      quantity: quantity, // Positive for incoming
      reason: 'Order cancellation - stock restored',
      referenceId,
    },
  });

  // Update cached quantity in inventory
  const updatedInventory = await tx.inventory.update({
    where: { id: inventory.id },
    data: {
      quantity: { increment: quantity },
    },
  });

  return updatedInventory;
};

/**
 * Check stock availability for multiple products
 * @param {string} storeId - Store ID
 * @param {Array<{productId: string, quantity: number}>} items - Items to check
 * @returns {Promise<Array>} Array of availability results
 */
const checkStockAvailability = async (storeId, items) => {
  const results = await Promise.all(
    items.map(async (item) => {
      const inventory = await prisma.inventory.findUnique({
        where: {
          storeId_productId: { storeId, productId: item.productId },
        },
        include: {
          product: { select: { name: true, sku: true } },
        },
      });

      return {
        productId: item.productId,
        productName: inventory?.product?.name || 'Unknown',
        requested: item.quantity,
        available: inventory?.quantity || 0,
        isAvailable: (inventory?.quantity || 0) >= item.quantity,
      };
    })
  );

  return results;
};

// ============================================
// CRUD OPERATIONS
// ============================================

/**
 * Create inventory record (add product to store)
 * @param {Object} data - Inventory data
 * @returns {Promise<Object>} Created inventory
 */
const createInventory = async (data) => {
  const { storeId, productId, quantity = 0, alertLimit = 10 } = data;

  // Check if store exists
  const store = await prisma.store.findUnique({
    where: { id: storeId },
  });
  if (!store) {
    throw AppError.notFound('Store not found', 'STORE_NOT_FOUND');
  }

  // Check if product exists
  const product = await prisma.product.findUnique({
    where: { id: productId },
  });
  if (!product) {
    throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  }

  // Check if inventory already exists
  const existing = await prisma.inventory.findUnique({
    where: {
      storeId_productId: { storeId, productId },
    },
  });
  if (existing) {
    throw AppError.badRequest(
      'Inventory already exists for this product in this store',
      'INVENTORY_EXISTS'
    );
  }

  // Create inventory with initial stock movement if quantity > 0
  const inventory = await prisma.$transaction(async (tx) => {
    const inv = await tx.inventory.create({
      data: {
        storeId,
        productId,
        quantity,
        alertLimit,
      },
      include: {
        product: { select: { id: true, name: true, sku: true, globalPrice: true } },
        store: { select: { id: true, name: true } },
      },
    });

    // Create initial stock movement if quantity > 0
    if (quantity > 0) {
      await tx.stockMovement.create({
        data: {
          inventoryId: inv.id,
          type: 'IN',
          quantity,
          reason: 'Initial stock',
        },
      });
    }

    return inv;
  });

  return inventory;
};

/**
 * Get inventory by ID
 * @param {string} id - Inventory ID
 * @returns {Promise<Object>} Inventory
 */
const getInventoryById = async (id) => {
  const inventory = await prisma.inventory.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, name: true, sku: true, globalPrice: true } },
      store: { select: { id: true, name: true } },
      stockMovements: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!inventory) {
    throw AppError.notFound('Inventory not found', 'INVENTORY_NOT_FOUND');
  }

  return inventory;
};

/**
 * List inventory for a store
 * @param {Object} options - Query options
 * @returns {Promise<Object>} Paginated inventory list
 */
const listInventory = async (options) => {
  const { storeId, lowStock = false, page = 1, limit = 20 } = options;

  const skip = (page - 1) * limit;

  // Build where clause
  const where = { storeId };

  // Get total count
  const total = await prisma.inventory.count({ where });

  // Get inventory with low stock filter applied after
  let inventories = await prisma.inventory.findMany({
    where,
    skip,
    take: limit,
    orderBy: { updatedAt: 'desc' },
    include: {
      product: { select: { id: true, name: true, sku: true, globalPrice: true } },
    },
  });

  // Filter low stock items if requested
  if (lowStock) {
    inventories = inventories.filter(inv => inv.quantity <= inv.alertLimit);
  }

  return {
    data: inventories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Update inventory settings (alert limit)
 * @param {string} id - Inventory ID
 * @param {Object} data - Update data
 * @returns {Promise<Object>} Updated inventory
 */
const updateInventory = async (id, data) => {
  const inventory = await prisma.inventory.findUnique({
    where: { id },
  });

  if (!inventory) {
    throw AppError.notFound('Inventory not found', 'INVENTORY_NOT_FOUND');
  }

  const updated = await prisma.inventory.update({
    where: { id },
    data: {
      alertLimit: data.alertLimit,
    },
    include: {
      product: { select: { id: true, name: true, sku: true, globalPrice: true } },
      store: { select: { id: true, name: true } },
    },
  });

  return updated;
};

/**
 * Add stock to inventory with movement tracking
 * @param {string} id - Inventory ID
 * @param {number} quantity - Quantity to add
 * @param {string} reason - Reason for adding stock
 * @returns {Promise<Object>} Updated inventory
 */
const addStock = async (id, quantity, reason = 'Stock replenishment') => {
  const inventory = await prisma.inventory.findUnique({
    where: { id },
  });

  if (!inventory) {
    throw AppError.notFound('Inventory not found', 'INVENTORY_NOT_FOUND');
  }

  const updated = await prisma.$transaction(async (tx) => {
    // Create stock movement
    await tx.stockMovement.create({
      data: {
        inventoryId: id,
        type: 'IN',
        quantity,
        reason,
      },
    });

    // Update inventory quantity
    return tx.inventory.update({
      where: { id },
      data: {
        quantity: { increment: quantity },
      },
      include: {
        product: { select: { id: true, name: true, sku: true, globalPrice: true } },
        store: { select: { id: true, name: true } },
      },
    });
  });

  return updated;
};

/**
 * Adjust stock (for corrections)
 * @param {string} id - Inventory ID
 * @param {number} quantity - Quantity change (can be negative)
 * @param {string} reason - Reason for adjustment
 * @returns {Promise<Object>} Updated inventory
 */
const adjustStock = async (id, quantity, reason) => {
  const inventory = await prisma.inventory.findUnique({
    where: { id },
  });

  if (!inventory) {
    throw AppError.notFound('Inventory not found', 'INVENTORY_NOT_FOUND');
  }

  // Check if adjustment would result in negative stock
  if (inventory.quantity + quantity < 0) {
    throw AppError.badRequest(
      `Cannot adjust stock. Current: ${inventory.quantity}, Adjustment: ${quantity}`,
      'INVALID_ADJUSTMENT'
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    // Create stock movement
    await tx.stockMovement.create({
      data: {
        inventoryId: id,
        type: 'ADJUST',
        quantity,
        reason,
      },
    });

    // Update inventory quantity
    return tx.inventory.update({
      where: { id },
      data: {
        quantity: { increment: quantity },
      },
      include: {
        product: { select: { id: true, name: true, sku: true, globalPrice: true } },
        store: { select: { id: true, name: true } },
      },
    });
  });

  return updated;
};

module.exports = {
  deductStock,
  restoreStock,
  checkStockAvailability,
  // CRUD operations
  createInventory,
  getInventoryById,
  listInventory,
  updateInventory,
  addStock,
  adjustStock,
};

