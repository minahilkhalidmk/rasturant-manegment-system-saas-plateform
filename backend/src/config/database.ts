import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/ApiError.js';
import { getCurrentTenantId, isTenantBypassed } from '../utils/tenant-context.js';

let PrismaClientClass: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  PrismaClientClass = require('@prisma/client').PrismaClient;
} catch (e: any) {
  logger.warn('⚠️ @prisma/client could not be loaded statically.');
}

const TENANT_MODELS = new Set([
  'Branch',
  'Rider',
  'Cuisine',
  'Category',
  'Product',
  'Ingredient',
  'Order',
  'Coupon',
  'StaffRole',
  'Employee',
  'PayrollRecord',
  'StoreSettings',
]);

let rawPrisma: any = null;
let scopedPrisma: any = null;
let isConnected = false;

function modelToDelegate(model: string): string {
  return model.charAt(0).toLowerCase() + model.slice(1);
}

function buildTenantScopedClient(baseClient: any): any {
  if (!baseClient || typeof baseClient.$extends !== 'function') {
    return baseClient;
  }

  return baseClient.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }: any) {
          if (!model || !TENANT_MODELS.has(model) || isTenantBypassed()) {
            return query(args);
          }

          const tenantId = getCurrentTenantId();
          const delegate = baseClient[modelToDelegate(model)];
          const nextArgs: any = args ? { ...args } : {};

          switch (operation) {
            case 'findMany':
            case 'findFirst':
            case 'findFirstOrThrow':
            case 'count':
            case 'aggregate':
            case 'groupBy': {
              nextArgs.where = { ...(nextArgs.where || {}), tenantId };
              return query(nextArgs);
            }

            case 'findUnique':
            case 'findUniqueOrThrow': {
              if (!delegate?.findFirst) return query(nextArgs);
              const found = await delegate.findFirst({
                ...nextArgs,
                where: { ...(nextArgs.where || {}), tenantId },
              });
              if (!found && operation === 'findUniqueOrThrow') {
                throw ApiError.notFound(`${model} not found`);
              }
              return found;
            }

            case 'create': {
              nextArgs.data = {
                ...(nextArgs.data || {}),
                tenantId: nextArgs.data?.tenantId || tenantId,
              };
              return query(nextArgs);
            }

            case 'createMany': {
              if (Array.isArray(nextArgs.data)) {
                nextArgs.data = nextArgs.data.map((row: any) => ({
                  ...row,
                  tenantId: row?.tenantId || tenantId,
                }));
              } else if (nextArgs.data && typeof nextArgs.data === 'object') {
                nextArgs.data = {
                  ...nextArgs.data,
                  tenantId: nextArgs.data.tenantId || tenantId,
                };
              }
              return query(nextArgs);
            }

            case 'updateMany': {
              nextArgs.where = { ...(nextArgs.where || {}), tenantId };
              if (nextArgs.data && typeof nextArgs.data === 'object') {
                const { tenantId: _drop, ...safeData } = nextArgs.data;
                nextArgs.data = safeData;
              }
              return query(nextArgs);
            }

            case 'deleteMany': {
              nextArgs.where = { ...(nextArgs.where || {}), tenantId };
              return query(nextArgs);
            }

            case 'update':
            case 'delete': {
              if (delegate?.findFirst) {
                const existing = await delegate.findFirst({
                  where: { ...(nextArgs.where || {}), tenantId },
                  select: { id: true },
                });
                if (!existing) {
                  throw ApiError.notFound(`${model} not found`);
                }
                nextArgs.where = { id: existing.id };
              }
              if (operation === 'update' && nextArgs.data && typeof nextArgs.data === 'object') {
                const { tenantId: _drop, ...safeData } = nextArgs.data;
                nextArgs.data = safeData;
              }
              return query(nextArgs);
            }

            case 'upsert': {
              if (nextArgs.create && typeof nextArgs.create === 'object') {
                nextArgs.create = {
                  ...nextArgs.create,
                  tenantId: nextArgs.create.tenantId || tenantId,
                };
              }
              if (nextArgs.update && typeof nextArgs.update === 'object') {
                const { tenantId: _drop, ...safeUpdate } = nextArgs.update;
                nextArgs.update = safeUpdate;
              }
              return query(nextArgs);
            }

            default:
              return query(nextArgs);
          }
        },
      },
    },
  });
}

export function getRawPrismaClient(): any {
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
    if (!rawPrisma && PrismaClientClass) {
      rawPrisma = new PrismaClientClass({
        log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
      });
    }
    return rawPrisma;
  } catch (err: any) {
    logger.warn(`⚠️ PrismaClient initialization failed: ${err?.message || err}`);
    return null;
  }
}

export function getPrismaClient(): any {
  const base = getRawPrismaClient();
  if (!base) return null;
  if (!scopedPrisma) {
    scopedPrisma = buildTenantScopedClient(base);
  }
  return scopedPrisma;
}

export async function connectDatabase(): Promise<boolean> {
  const client = getRawPrismaClient();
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
  if (rawPrisma && isConnected) {
    await rawPrisma.$disconnect();
    logger.info('🔌 MySQL database connection closed.');
  }
}
