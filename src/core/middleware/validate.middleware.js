/**
 * Validation Middleware
 * Following context.md: Always validate inputs using a validation library (Joi)
 */
const AppError = require('../errors/AppError');

/**
 * Create validation middleware from Joi schema
 * @param {Object} schema - Joi schema object with body, params, query
 */
const validate = (schema) => {
  return (req, res, next) => {
    const validationOptions = {
      abortEarly: false, // Collect all errors
      stripUnknown: true, // Remove unknown fields
    };

    const errors = [];

    // Validate body
    if (schema.body) {
      const { error, value } = schema.body.validate(req.body, validationOptions);
      if (error) {
        errors.push(...error.details.map(d => ({ field: d.path.join('.'), message: d.message })));
      } else {
        req.body = value;
      }
    }

    // Validate params
    if (schema.params) {
      const { error, value } = schema.params.validate(req.params, validationOptions);
      if (error) {
        errors.push(...error.details.map(d => ({ field: d.path.join('.'), message: d.message })));
      } else {
        req.params = value;
      }
    }

    // Validate query
    if (schema.query) {
      const { error, value } = schema.query.validate(req.query, validationOptions);
      if (error) {
        errors.push(...error.details.map(d => ({ field: d.path.join('.'), message: d.message })));
      } else {
        req.query = value;
      }
    }

    if (errors.length > 0) {
      return next(
        AppError.badRequest(
          errors.map(e => `${e.field}: ${e.message}`).join('; '),
          'VALIDATION_ERROR'
        )
      );
    }

    next();
  };
};

module.exports = { validate };
