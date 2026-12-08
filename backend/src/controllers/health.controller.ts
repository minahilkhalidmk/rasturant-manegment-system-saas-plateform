import { Request, Response } from 'express';
import { ApiResponse } from '../utils/ApiResponse.js';
import { catchAsync } from './base.controller.js';
import { getPrismaClient } from '../config/database.js';
import { RevolutConfig } from '../config/revolut.config.js';

const EXPECTED_COLUMNS: { table: string; column: string }[] = [
  { table: 'User', column: 'role' },
  { table: 'User', column: 'branchId' },
  { table: 'User', column: 'savedAddresses' },
  { table: 'User', column: 'savedCards' },
  { table: 'Branch', column: 'slug' },
  { table: 'Product', column: 'optionGroups' },
  { table: 'Product', column: 'recipeIngredients' },
  { table: 'Order', column: 'branchId' },
  { table: 'Order', column: 'riderId' },
  { table: 'Order', column: 'riderName' },
  { table: 'Order', column: 'revolutOrderId' },
];

export class HealthController {
  public getHealth = catchAsync(async (req: Request, res: Response) => {
    const prisma = getPrismaClient() as any;
    let mysql = false;
    let mysqlError: string | null = null;
    const schema = {
      branches: 0,
      staff: [] as { email: string; role: string; branchId: string | null }[],
      missingColumns: [] as string[],
    };

    if (prisma) {
      try {
        await prisma.$queryRaw`SELECT 1`;
        mysql = true;
      } catch (err: any) {
        mysqlError = err?.message || String(err);
      }

      if (mysql) {
        try {
          const branchRows = await prisma.$queryRawUnsafe('SELECT COUNT(*) AS count FROM Branch');
          schema.branches = Number(branchRows?.[0]?.count || 0);
        } catch {
          schema.missingColumns.push('Branch table');
        }

        try {
          const staffRows = await prisma.$queryRawUnsafe(
            `SELECT email, role, branchId FROM \`User\` WHERE role IN ('ADMIN','SUPER_ADMIN','BRANCH_ADMIN') ORDER BY email`
          );
          schema.staff = Array.isArray(staffRows)
            ? staffRows.map((row: any) => ({
                email: String(row.email || ''),
                role: String(row.role || ''),
                branchId: row.branchId || null,
              }))
            : [];
        } catch (err: any) {
          schema.missingColumns.push(`User staff lookup: ${err?.message || err}`);
        }

        for (const { table, column } of EXPECTED_COLUMNS) {
          try {
            const rows = await prisma.$queryRawUnsafe(
              `SELECT COLUMN_NAME FROM information_schema.COLUMNS
               WHERE TABLE_SCHEMA = DATABASE()
                 AND LOWER(TABLE_NAME) = LOWER('${table}')
                 AND LOWER(COLUMN_NAME) = LOWER('${column}') LIMIT 1`
            );
            if (!Array.isArray(rows) || rows.length === 0) {
              schema.missingColumns.push(`${table}.${column}`);
            }
          } catch {
            schema.missingColumns.push(`${table}.${column}`);
          }
        }
      }
    }

    const rawRevolutKey = (process.env.REVOLUT_SECRET_KEY || '').trim();
    let revolutIssue: string | null = null;
    if (!rawRevolutKey) {
      revolutIssue = 'REVOLUT_SECRET_KEY is not set';
    } else if (rawRevolutKey.startsWith('"') || rawRevolutKey.startsWith("'")) {
      revolutIssue = 'REVOLUT_SECRET_KEY has quotes around it';
    } else if (rawRevolutKey.startsWith('pk_') || rawRevolutKey.startsWith('pk-')) {
      revolutIssue = 'REVOLUT_SECRET_KEY starts with pk_ (public key) instead of sk_ (secret key)';
    } else if (!rawRevolutKey.startsWith('sk_') && !rawRevolutKey.startsWith('sk-')) {
      revolutIssue = 'REVOLUT_SECRET_KEY does not start with sk_ or sk-';
    } else if (rawRevolutKey.length < 20) {
      revolutIssue = 'REVOLUT_SECRET_KEY is too short (< 20 chars)';
    }

    let revolutLiveTest: { ok: boolean; status: number | null; body: string | null } | null = null;
    if (req.query.checkRevolut === '1' && RevolutConfig.isConfigured()) {
      try {
        const resp = await fetch(`${RevolutConfig.API_BASE_URL}/orders?limit=1`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${RevolutConfig.secretKey}`,
            'Revolut-Api-Version': RevolutConfig.API_VERSION,
          },
        });
        const text = await resp.text().catch(() => '');
        revolutLiveTest = {
          ok: resp.ok,
          status: resp.status,
          body: resp.ok ? 'OK' : text.slice(0, 300),
        };
      } catch (err: any) {
        revolutLiveTest = {
          ok: false,
          status: null,
          body: err?.message || String(err),
        };
      }
    }

    const healthStatus = {
      status: 'UP',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      service: 'Restaurant Management SaaS API',
      environment: process.env.NODE_ENV || 'development',
      mysql,
      hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
      persistenceType: process.env.PERSISTENCE_TYPE || 'unset',
      mysqlError,
      revolut: {
        configured: RevolutConfig.isConfigured(),
        hasSecretKey: Boolean(rawRevolutKey),
        apiUrl: RevolutConfig.API_BASE_URL,
        issue: revolutIssue,
        liveTest: revolutLiveTest,
      },
      schema,
      memoryUsage: process.memoryUsage(),
    };

    return ApiResponse.success(res, healthStatus, 'System health operational');
  });
}
