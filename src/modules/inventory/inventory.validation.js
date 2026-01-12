/**
 * Inventory Validation Schemas
 * Following context.md: Always validate inputs using Joi
 */
const Joi = require('joi');

// UUID validation pattern
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Create inventory validation schema
 * Add a product to store's inventory
 */
const createInventorySchema = {
  body: Joi.object({
    storeId: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'storeId must be a valid UUID' }),
    productId: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'productId must be a valid UUID' }),
    quantity: Joi.number().integer().min(0).default(0)
      .messages({ 'number.min': 'Quantity cannot be negative' }),
    alertLimit: Joi.number().integer().min(0).default(10)
      .messages({ 'number.min': 'Alert limit cannot be negative' }),
  }),
};

/**
 * List inventory validation schema
 */
const listInventorySchema = {
  query: Joi.object({
    storeId: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'storeId must be a valid UUID' }),
    lowStock: Joi.boolean().optional(),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
  }),
};

/**
 * Get inventory by ID validation schema
 */
const getInventorySchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'Inventory ID must be a valid UUID' }),
  }),
};

/**
 * Update inventory validation schema
 */
const updateInventorySchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'Inventory ID must be a valid UUID' }),
  }),
  body: Joi.object({
    alertLimit: Joi.number().integer().min(0).optional()
      .messages({ 'number.min': 'Alert limit cannot be negative' }),
  }),
};

/**
 * Add stock validation schema
 * Adds stock with proper movement tracking
 */
const addStockSchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'Inventory ID must be a valid UUID' }),
  }),
  body: Joi.object({
    quantity: Joi.number().integer().min(1).required()
      .messages({ 
        'number.min': 'Quantity must be at least 1',
        'any.required': 'Quantity is required',
      }),
    reason: Joi.string().max(255).optional()
      .default('Stock replenishment'),
  }),
};

/**
 * Adjust stock validation schema
 * For stock adjustments (corrections)
 */
const adjustStockSchema = {
  params: Joi.object({
    id: Joi.string().pattern(uuidPattern).required()
      .messages({ 'string.pattern.base': 'Inventory ID must be a valid UUID' }),
  }),
  body: Joi.object({
    quantity: Joi.number().integer().required()
      .messages({ 'any.required': 'Quantity is required' }),
    reason: Joi.string().max(255).required()
      .messages({ 'any.required': 'Reason is required for stock adjustment' }),
  }),
};

module.exports = {
  createInventorySchema,
  listInventorySchema,
  getInventorySchema,
  updateInventorySchema,
  addStockSchema,
  adjustStockSchema,
};
