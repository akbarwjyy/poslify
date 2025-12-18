/**
 * Order Controller
 * Following context.md: Request handling, validation calls, response formatting
 */
const orderService = require('./order.service');
const asyncWrapper = require('../../core/utils/asyncWrapper');
const { sendSuccess, sendPaginated, getPaginationMeta } = require('../../core/utils/responseHandler');

/**
 * Create new order
 * POST /api/orders
 */
const createOrder = asyncWrapper(async (req, res) => {
  const { storeId, items, idempotencyKey } = req.body;
  const cashierId = req.user.id;

  const order = await orderService.createOrder({
    storeId,
    cashierId,
    items,
    idempotencyKey,
  });

  sendSuccess(res, order, 201);
});

/**
 * Get order by ID
 * GET /api/orders/:id
 */
const getOrderById = asyncWrapper(async (req, res) => {
  const { id } = req.params;
  const storeId = req.query.storeId || req.storeId;

  const order = await orderService.getOrderById(id, storeId);

  sendSuccess(res, order);
});

/**
 * List orders with pagination
 * GET /api/orders
 */
const listOrders = asyncWrapper(async (req, res) => {
  const { storeId, status, page, limit, sortBy, sortOrder } = req.query;

  const { orders, total } = await orderService.listOrders({
    storeId,
    status,
    page,
    limit,
    sortBy,
    sortOrder,
  });

  const pagination = getPaginationMeta(page, limit, total);
  sendPaginated(res, orders, pagination);
});

/**
 * Pay order
 * PATCH /api/orders/:id/pay
 */
const payOrder = asyncWrapper(async (req, res) => {
  const { id } = req.params;
  const storeId = req.query.storeId || req.body.storeId || req.storeId;

  const order = await orderService.payOrder(id, storeId);

  sendSuccess(res, order);
});

/**
 * Cancel order
 * DELETE /api/orders/:id
 */
const cancelOrder = asyncWrapper(async (req, res) => {
  const { id } = req.params;
  const storeId = req.query.storeId || req.storeId;

  const order = await orderService.cancelOrder(id, storeId);

  sendSuccess(res, order);
});

module.exports = {
  createOrder,
  getOrderById,
  listOrders,
  payOrder,
  cancelOrder,
};
