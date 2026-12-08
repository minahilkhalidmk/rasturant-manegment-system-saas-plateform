import { logger } from '../utils/logger.js';

let PrismaClientClass: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  PrismaClientClass = require('@prisma/client').PrismaClient;
} catch (e: any) {
  logger.warn('⚠️ @prisma/client could not be loaded statically.');
}

let prisma: any = null;
let isConnected = false;

export function getPrismaClient(): any {
  if (process.env.PERSISTENCE_TYPE === 'memory') {
    return null;
  }

  if (!PrismaClientClass) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      PrismaClientClass = require('@prisma/client').PrismaClient;
    } catch (e: any) {
      logger.warn(`⚠️ PrismaClient runtime load failed: ${e?.message || e}`);
      return null;
    }
  }

  try {
    if (!prisma && PrismaClientClass) {
      prisma = new PrismaClientClass({
        log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
      });
    }
    return prisma;
  } catch (err: any) {
    logger.warn(`⚠️ PrismaClient initialization failed: ${err?.message || err}`);
    return null;
  }
}

export async function connectDatabase(): Promise<boolean> {
  const client = getPrismaClient();
  if (!client) {
    logger.info('🗄️ Database persistence mode set to [IN-MEMORY REPOSITORY]');
    return false;
  }

  try {
    await client.$connect();
    isConnected = true;
    logger.info('🗄️ MySQL database connected successfully via Prisma ORM');
    return true;
  } catch (error: any) {
    logger.warn(`⚠️ Could not connect to MySQL. Check DATABASE_URL in backend/.env. Error: ${error?.message || error}`);
    isConnected = false;
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (prisma && isConnected) {
    await prisma.$disconnect();
    logger.info('🔌 MySQL database connection closed.');
  }
}
