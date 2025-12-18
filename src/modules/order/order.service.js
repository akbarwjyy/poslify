/**
 * Order Service
 * Following context.md:
 * - Atomic: All order creation logic wrapped in Prisma.$transaction
 * - Flow: Order Draft -> Payment Processing -> Order Paid -> Inventory Deducted -> Receipt Generated
 * - Rollback: If any step fails, inventory deduction must strictly rollback
 * - Idempotency: Implement idempotency keys for POST /orders
 * - Optimistic Locking: Use version column in products to prevent race conditions
 */
const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const inventoryService = require('../inventory/inventory.service');

/**
 * Create a new order (Draft status)
 * Uses atomic transaction and idempotency key checking
 * @param {Object} data - Order data
 * @param {string} data.storeId - Store ID
 * @param {string} data.cashierId - Cashier user ID
 * @param {Array} data.items - Order items [{productId, quantity}]
 * @param {string} data.idempotencyKey - Optional idempotency key
 * @returns {Promise<Object>} Created order
 */
const createOrder = async ({ storeId, cashierId, items, idempotencyKey }) => {
  // Check idempotency key first (outside transaction for efficiency)
  if (idempotencyKey) {
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey },
      include: { orderItems: true },
    });

    if (existingOrder) {
      // Return existing order if idempotency key matches
      return existingOrder;
    }
  }

  // Use atomic transaction for all order operations
  const order = await prisma.$transaction(async (tx) => {
    // Get all products with their current versions (optimistic locking prep)
    const productIds = items.map(item => item.productId);
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
    });

    // Validate all products exist
    if (products.length !== productIds.length) {
      const foundIds = products.map(p => p.id);
      const missingIds = productIds.filter(id => !foundIds.includes(id));
      throw AppError.notFound(
        `Products not found: ${missingIds.join(', ')}`,
        'PRODUCT_NOT_FOUND'
      );
    }

    // Check stock availability
    const stockCheck = await inventoryService.checkStockAvailability(storeId, items);
    const unavailableItems = stockCheck.filter(item => !item.isAvailable);

    if (unavailableItems.length > 0) {
      const errorDetails = unavailableItems
        .map(item => `${item.productName}: requested ${item.requested}, available ${item.available}`)
        .join('; ');
      throw AppError.badRequest(
        `Insufficient stock: ${errorDetails}`,
        'INSUFFICIENT_STOCK'
      );
    }

    // Calculate total amount and prepare order items
    const orderItems = items.map(item => {
      const product = products.find(p => p.id === item.productId);
      return {
        productId: item.productId,
        quantity: item.quantity,
        priceAtPurchase: product.globalPrice,
      };
    });

    const totalAmount = orderItems.reduce(
      (sum, item) => sum + (Number(item.priceAtPurchase) * item.quantity),
      0
    );

    // Create order with items
    const newOrder = await tx.order.create({
      data: {
        storeId,
        cashierId,
        totalAmount,
        status: 'PENDING',
        idempotencyKey,
        orderItems: {
          create: orderItems,
        },
      },
      include: {
        orderItems: {
          include: {
            product: { select: { name: true, sku: true } },
          },
        },
        store: { select: { name: true } },
        cashier: { select: { email: true } },
      },
    });

    return newOrder;
  });

  return order;
};

/**
 * Get order by ID
 * @param {string} orderId - Order ID
 * @param {string} storeId - Store ID for scope validation
 * @returns {Promise<Object>} Order with items
 */
const getOrderById = async (orderId, storeId) => {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      storeId, // Ensure store scoping
    },
    include: {
      orderItems: {
        include: {
          product: { select: { id: true, name: true, sku: true } },
        },
      },
      store: { select: { id: true, name: true } },
      cashier: { select: { id: true, email: true } },
    },
  });

  if (!order) {
    throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  }

  return order;
};

/**
 * List orders with pagination
 * Following context.md: always assume pagination is required
 * @param {Object} params - Query parameters
 * @returns {Promise<{orders: Array, total: number}>}
 */
const listOrders = async ({ storeId, status, page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' }) => {
  const where = { storeId };
  
  if (status) {
    where.status = status;
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        orderItems: {
          include: {
            product: { select: { name: true, sku: true } },
          },
        },
        cashier: { select: { email: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);

  return { orders, total };
};

/**
 * Pay order - Marks order as PAID and deducts inventory
 * Following context.md:
 * - Flow: Payment Processing -> Order Paid -> Inventory Deducted
 * - Uses atomic transaction
 * @param {string} orderId - Order ID
 * @param {string} storeId - Store ID for scope validation
 * @returns {Promise<Object>} Updated order
 */
const payOrder = async (orderId, storeId) => {
  const paidOrder = await prisma.$transaction(async (tx) => {
    // Get order with items
    const order = await tx.order.findFirst({
      where: { id: orderId, storeId },
      include: { orderItems: true },
    });

    if (!order) {
      throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }

    if (order.status !== 'PENDING') {
      throw AppError.badRequest(
        `Cannot pay order with status '${order.status}'`,
        'INVALID_ORDER_STATUS'
      );
    }

    // Deduct inventory for each item (with ledger entries)
    for (const item of order.orderItems) {
      await inventoryService.deductStock(
        tx,
        storeId,
        item.productId,
        item.quantity,
        orderId
      );
    }

    // Update order status to PAID
    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data: { status: 'PAID' },
      include: {
        orderItems: {
          include: {
            product: { select: { name: true, sku: true } },
          },
        },
        store: { select: { name: true } },
        cashier: { select: { email: true } },
      },
    });

    return updatedOrder;
  });

  return paidOrder;
};

/**
 * Cancel order - Marks order as CANCELLED and restores inventory if needed
 * Following context.md: Rollback - If any step fails, inventory deduction must strictly rollback
 * @param {string} orderId - Order ID
 * @param {string} storeId - Store ID for scope validation
 * @returns {Promise<Object>} Cancelled order
 */
const cancelOrder = async (orderId, storeId) => {
  const cancelledOrder = await prisma.$transaction(async (tx) => {
    // Get order with items
    const order = await tx.order.findFirst({
      where: { id: orderId, storeId },
      include: { orderItems: true },
    });

    if (!order) {
      throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }

    if (order.status === 'CANCELLED') {
      throw AppError.badRequest('Order is already cancelled', 'ORDER_ALREADY_CANCELLED');
    }

    // If order was PAID, restore inventory
    if (order.status === 'PAID') {
      for (const item of order.orderItems) {
        await inventoryService.restoreStock(
          tx,
          storeId,
          item.productId,
          item.quantity,
          orderId
        );
      }
    }

    // Update order status to CANCELLED
    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data: { status: 'CANCELLED' },
      include: {
        orderItems: {
          include: {
            product: { select: { name: true, sku: true } },
          },
        },
        store: { select: { name: true } },
        cashier: { select: { email: true } },
      },
    });

    return updatedOrder;
  });

  return cancelledOrder;
};

module.exports = {
  createOrder,
  getOrderById,
  listOrders,
  payOrder,
  cancelOrder,
};
