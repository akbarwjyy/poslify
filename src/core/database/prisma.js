/**
 * Prisma Database Client
 * Singleton instance following context.md conventions
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' 
    ? ['query', 'info', 'warn', 'error']
    : ['error'],
});

module.exports = prisma;
