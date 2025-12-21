/**
 * Auth Validation Schemas
 * Following context.md: Always validate inputs using Joi
 */
const Joi = require('joi');

// UUID validation pattern
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Register validation schema
 */
const registerSchema = {
  body: Joi.object({
    email: Joi.string()
      .email()
      .required()
      .lowercase()
      .trim()
      .messages({
        'string.email': 'Please provide a valid email address',
        'any.required': 'Email is required',
      }),
    password: Joi.string()
      .min(8)
      .max(128)
      .required()
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .messages({
        'string.min': 'Password must be at least 8 characters long',
        'string.max': 'Password must not exceed 128 characters',
        'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
        'any.required': 'Password is required',
      }),
    role: Joi.string()
      .valid('OWNER', 'ADMIN', 'CASHIER')
      .default('CASHIER')
      .messages({
        'any.only': 'Role must be one of: OWNER, ADMIN, CASHIER',
      }),
    storeName: Joi.string()
      .min(3)
      .max(100)
      .when('role', {
        is: 'OWNER',
        then: Joi.required(),
        otherwise: Joi.forbidden(),
      })
      .messages({
        'string.min': 'Store name must be at least 3 characters',
        'string.max': 'Store name must not exceed 100 characters',
        'any.required': 'Store name is required for OWNER role',
        'any.unknown': 'Store name should only be provided for OWNER role',
      }),
  }),
};

/**
 * Login validation schema
 */
const loginSchema = {
  body: Joi.object({
    email: Joi.string()
      .email()
      .required()
      .lowercase()
      .trim()
      .messages({
        'string.email': 'Please provide a valid email address',
        'any.required': 'Email is required',
      }),
    password: Joi.string()
      .required()
      .messages({
        'any.required': 'Password is required',
      }),
  }),
};

/**
 * Get current user validation schema
 */
const getCurrentUserSchema = {
  // No body/params validation needed, relies on auth middleware
};

/**
 * Change password validation schema
 */
const changePasswordSchema = {
  body: Joi.object({
    currentPassword: Joi.string()
      .required()
      .messages({
        'any.required': 'Current password is required',
      }),
    newPassword: Joi.string()
      .min(8)
      .max(128)
      .required()
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .messages({
        'string.min': 'New password must be at least 8 characters long',
        'string.max': 'New password must not exceed 128 characters',
        'string.pattern.base': 'New password must contain at least one uppercase letter, one lowercase letter, and one number',
        'any.required': 'New password is required',
      }),
  }),
};

module.exports = {
  registerSchema,
  loginSchema,
  getCurrentUserSchema,
  changePasswordSchema,
};
