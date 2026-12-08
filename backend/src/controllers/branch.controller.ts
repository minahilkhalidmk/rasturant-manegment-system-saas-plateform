import { Request, Response, NextFunction } from 'express';
import { getPrismaClient } from '../config/database.js';
import { DEFAULT_BRANCHES } from '../config/branches.js';
import { ApiResponse } from '../utils/ApiResponse.js';

export class BranchController {
  async getBranches(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const prisma = getPrismaClient() as any;
      if (prisma) {
        try {
          const records = await prisma.branch.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' },
          });
          if (records?.length) {
            ApiResponse.success(res, records, 'Branches retrieved successfully');
            return;
          }
        } catch {
          // Fall through to seeded defaults
        }
      }
      ApiResponse.success(res, DEFAULT_BRANCHES, 'Branches retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const branchController = new BranchController();
