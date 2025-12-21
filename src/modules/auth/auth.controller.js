/**
 * Auth Controller
 * Request handling for authentication endpoints
 */
const authService = require('./auth.service');
const asyncWrapper = require('../../core/utils/asyncWrapper');
const { sendSuccess } = require('../../core/utils/responseHandler');

/**
 * Register new user
 * POST /api/auth/register
 */
const register = asyncWrapper(async (req, res) => {
  const { email, password, role, storeName } = req.body;

  const result = await authService.register({
    email,
    password,
    role,
    storeName,
  });

  sendSuccess(res, result, 201);
});

/**
 * Login user
 * POST /api/auth/login
 */
const login = asyncWrapper(async (req, res) => {
  const { email, password } = req.body;

  const result = await authService.login({ email, password });

  sendSuccess(res, result);
});

/**
 * Get current authenticated user
 * GET /api/auth/me
 */
const getCurrentUser = asyncWrapper(async (req, res) => {
  const userId = req.user.id;

  const user = await authService.getCurrentUser(userId);

  sendSuccess(res, user);
});

/**
 * Change password
 * PATCH /api/auth/change-password
 */
const changePassword = asyncWrapper(async (req, res) => {
  const userId = req.user.id;
  const { currentPassword, newPassword } = req.body;

  const result = await authService.changePassword(
    userId,
    currentPassword,
    newPassword
  );

  sendSuccess(res, result);
});

module.exports = {
  register,
  login,
  getCurrentUser,
  changePassword,
};
