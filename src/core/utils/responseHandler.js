/**
 * Response Handler Utilities
 * Following context.md standardized response format
 */

/**
 * Send success response
 * @param {import('express').Response} res
 * @param {Object} data - Response data
 * @param {number} statusCode - HTTP status code (default: 200)
 * @param {Object} meta - Optional metadata (pagination, etc.)
 */
const sendSuccess = (res, data, statusCode = 200, meta = null) => {
  const response = {
    success: true,
    data,
  };

  if (meta) {
    response.meta = meta;
  }

  res.status(statusCode).json(response);
};

/**
 * Send paginated response
 * @param {import('express').Response} res
 * @param {Array} data - Array of items
 * @param {Object} pagination - Pagination info { page, limit, total, totalPages }
 */
const sendPaginated = (res, data, pagination) => {
  res.status(200).json({
    success: true,
    data,
    meta: {
      pagination,
    },
  });
};

/**
 * Calculate pagination metadata
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @param {number} total - Total items
 * @returns {Object} Pagination metadata
 */
const getPaginationMeta = (page, limit, total) => {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
};

module.exports = {
  sendSuccess,
  sendPaginated,
  getPaginationMeta,
};
