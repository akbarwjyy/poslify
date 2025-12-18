/**
 * Order Validation Schemas
 * Following context.md: Always validate inputs using Joi
 */
const Joi = require('joi');

// UUID validation pattern
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Create order validation schema
 */
const createOrderSchema = {
  body: Joi.object({
    storeId: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'storeId must be a valid UUID' }),
    idempotencyKey: Joi.string().max(255).optional(),
    items: Joi.array().items(
      Joi.object({
        productId: Joi.string().pattern(uuidPattern).required()
          .messages({ 'string.pattern.base': 'productId must be a valid UUID' }),
        quantity: Joi.number().integer().min(1).required()
          .messages({ 'number.min': 'Quantity must be at least 1' }),
      })
    ).min(1).required()
      .messages({ 'array.min': 'Order must have at least one item' }),
  }),
};

/**
 * Get order by ID validation schema
 */
const getOrderSchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'Order ID must be a valid UUID' }),
  }),
};

/**
 * List orders validation schema (with pagination)
 */
const listOrdersSchema = {
  query: Joi.object({
    storeId: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'storeId must be a valid UUID' }),
    status: Joi.string().valid('PENDING', 'PAID', 'CANCELLED').optional(),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    sortBy: Joi.string().valid('createdAt', 'totalAmount').default('createdAt'),
    sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
  }),
};

/**
 * Update order status validation schema
 */
const updateOrderStatusSchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required(),
  }),
  body: Joi.object({
    status: Joi.string().valid('PAID', 'CANCELLED').required()
      .messages({ 'any.only': 'Status must be either PAID or CANCELLED' }),
  }),
};

/**
 * Pay order validation schema
 */
const payOrderSchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required(),
  }),
};

/**
 * Cancel order validation schema
 */
const cancelOrderSchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required(),
  }),
};

module.exports = {
  createOrderSchema,
  getOrderSchema,
  listOrdersSchema,
  updateOrderStatusSchema,
  payOrderSchema,
  cancelOrderSchema,
};
