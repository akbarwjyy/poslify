/**
 * Authentication Middleware
 * Following context.md: JWT (Access + Refresh Token)
 */
const AppError = require('../errors/AppError');
const prisma = require('../database/prisma');
const { verifyToken, extractTokenFromHeader } = require('../utils/jwtHelper');

/**
 * Verify JWT token and attach user to request
 */
const authenticate = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      throw AppError.unauthorized('No token provided', 'NO_TOKEN');
    }

    // Verify token using jwtHelper
    const decoded = verifyToken(token);

    // Get user from database (decoded contains id, email, role)
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    if (!user) {
      throw AppError.unauthorized('User not found', 'USER_NOT_FOUND');
    }

    // Attach user to request
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      next(AppError.unauthorized('Authentication failed', 'AUTH_FAILED'));
    }
  }
};

module.exports = { authenticate };
