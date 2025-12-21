/**
 * Auth Service
 * Business logic for authentication operations
 */
const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const { hashPassword, comparePassword } = require('../../core/utils/passwordHelper');
const { generateToken } = require('../../core/utils/jwtHelper');

/**
 * Register a new user
 * For OWNER role: Also creates a store
 * @param {Object} data - User registration data
 * @returns {Promise<Object>} Created user and token
 */
const register = async ({ email, password, role = 'CASHIER', storeName }) => {
  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw AppError.badRequest('Email already registered', 'EMAIL_EXISTS');
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Prepare user data
  const userData = {
    email,
    passwordHash,
    role,
  };

  let user;
  let store = null;

  // Use transaction for OWNER role (create user + store)
  if (role === 'OWNER') {
    if (!storeName) {
      throw AppError.badRequest('Store name is required for OWNER role', 'STORE_NAME_REQUIRED');
    }

    const result = await prisma.$transaction(async (tx) => {
      // Create user
      const newUser = await tx.user.create({
        data: userData,
        select: {
          id: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      // Create store
      const newStore = await tx.store.create({
        data: {
          name: storeName,
          ownerId: newUser.id,
        },
      });

      return { user: newUser, store: newStore };
    });

    user = result.user;
    store = result.store;
  } else {
    // For non-OWNER roles, just create user
    user = await prisma.user.create({
      data: userData,
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
  }

  // Generate JWT token
  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    user,
    store,
    token,
  };
};

/**
 * Login user
 * @param {Object} credentials - User credentials
 * @returns {Promise<Object>} User data and token
 */
const login = async ({ email, password }) => {
  // Find user by email
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      ownedStores: true, // Include stores if user is owner
    },
  });

  if (!user) {
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  // Verify password
  const isPasswordValid = await comparePassword(password, user.passwordHash);

  if (!isPasswordValid) {
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  // Generate JWT token
  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  // Remove password hash from response
  const { passwordHash, ...userWithoutPassword } = user;

  return {
    user: userWithoutPassword,
    token,
  };
};

/**
 * Get current user by ID
 * @param {String} userId - User ID
 * @returns {Promise<Object>} User data
 */
const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      ownedStores: {
        select: {
          id: true,
          name: true,
          createdAt: true,
        },
      },
    },
  });

  if (!user) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }

  return user;
};

/**
 * Change user password
 * @param {String} userId - User ID
 * @param {String} currentPassword - Current password
 * @param {String} newPassword - New password
 * @returns {Promise<Object>} Success message
 */
const changePassword = async (userId, currentPassword, newPassword) => {
  // Get user with password hash
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }

  // Verify current password
  const isPasswordValid = await comparePassword(currentPassword, user.passwordHash);

  if (!isPasswordValid) {
    throw AppError.unauthorized('Current password is incorrect', 'INVALID_PASSWORD');
  }

  // Hash new password
  const newPasswordHash = await hashPassword(newPassword);

  // Update password
  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: newPasswordHash,
      updatedAt: new Date(),
    },
  });

  return {
    message: 'Password changed successfully',
  };
};

module.exports = {
  register,
  login,
  getCurrentUser,
  changePassword,
};
