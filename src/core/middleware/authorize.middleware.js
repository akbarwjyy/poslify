/**
 * Authorization Middleware
 * Following context.md: RBAC - Strict Role-Based Access Control (Owner, Admin, Cashier)
 */
const AppError = require('../errors/AppError');

// Role hierarchy: Owner > Admin > Cashier
const ROLE_HIERARCHY = {
  OWNER: 3,
  ADMIN: 2,
  CASHIER: 1,
};

/**
 * Check if user has required role(s)
 * @param {...string} allowedRoles - Roles allowed to access the route
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized('Not authenticated', 'NOT_AUTHENTICATED'));
    }

    const userRole = req.user.role;

    if (!allowedRoles.includes(userRole)) {
      return next(
        AppError.forbidden(
          `Role '${userRole}' is not authorized to access this resource`,
          'INSUFFICIENT_PERMISSIONS'
        )
      );
    }

    next();
  };
};

/**
 * Check if user has minimum role level
 * @param {string} minimumRole - Minimum role required
 */
const authorizeMinLevel = (minimumRole) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized('Not authenticated', 'NOT_AUTHENTICATED'));
    }

    const userLevel = ROLE_HIERARCHY[req.user.role] || 0;
    const requiredLevel = ROLE_HIERARCHY[minimumRole] || 0;

    if (userLevel < requiredLevel) {
      return next(
        AppError.forbidden(
          `Minimum role '${minimumRole}' required`,
          'INSUFFICIENT_PERMISSIONS'
        )
      );
    }

    next();
  };
};

module.exports = { authorize, authorizeMinLevel, ROLE_HIERARCHY };
