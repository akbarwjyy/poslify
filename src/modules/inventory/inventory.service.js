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

module.exports = {
  deductStock,
  restoreStock,
  checkStockAvailability,
};
