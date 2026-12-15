import { Request, Response, NextFunction } from 'express';
import { getPrismaClient } from '../config/database.js';
import { DEFAULT_BRANCHES } from '../config/branches.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { DEFAULT_TENANT_ID, getCurrentTenantId } from '../utils/tenant-context.js';

export class BranchController {
  async getBranches(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const prisma = getPrismaClient() as any;
      const tenantId = getCurrentTenantId();
      if (prisma) {
        try {
          const records = await prisma.branch.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' },
          });
          if (records?.length || tenantId !== DEFAULT_TENANT_ID) {
            ApiResponse.success(res, records || [], 'Branches retrieved successfully');
            return;
          }
        } catch {
          // Fall through to seeded defaults for default tenant only
        }
      }
      ApiResponse.success(
        res,
        tenantId === DEFAULT_TENANT_ID ? DEFAULT_BRANCHES : [],
        'Branches retrieved successfully'
      );
    } catch (error) {
      next(error);
    }
  }
}

export const branchController = new BranchController();
