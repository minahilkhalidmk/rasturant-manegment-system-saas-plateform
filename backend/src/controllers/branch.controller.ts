import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { getPrismaClient, getRawPrismaClient } from '../config/database.js';
import { DEFAULT_BRANCHES } from '../config/branches.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword } from '../utils/admin-token.js';
import {
  createCustomerUser,
  findCustomerByEmail,
  updateCustomerPassword,
} from '../utils/customer-register.js';
import {
  DEFAULT_TENANT_ID,
  getCurrentTenantId,
  slugifyTenant,
} from '../utils/tenant-context.js';

export class BranchController {
  /**
   * Public: GET /api/v1/branches
   * Lists active branches for the active restaurant tenant (shown to customers at checkout).
   */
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

  /**
   * Admin (Super Admin): GET /api/v1/admin/branches
   * Lists ALL branches (active + hidden) for THIS restaurant tenant with isolated counts & Branch Admin info.
   */
  async getAdminBranches(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const prisma = getPrismaClient() as any;
      const rawPrisma = getRawPrismaClient();
      const tenantId = getCurrentTenantId();
      if (!prisma || !rawPrisma) {
        ApiResponse.success(res, [], 'Branches retrieved successfully');
        return;
      }

      const branches = await prisma.branch.findMany({
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      });

      const [adminRows, orderCounts, staffCounts, riderCounts, ingredientCounts] = await Promise.all([
        rawPrisma
          .$queryRawUnsafe(
            `SELECT id, name, email, branchId FROM \`User\` WHERE tenantId = ? AND role = 'BRANCH_ADMIN' AND branchId IS NOT NULL`,
            tenantId
          )
          .catch(() => []),
        rawPrisma
          .$queryRawUnsafe(
            `SELECT branchId, COUNT(*) AS cnt FROM \`Order\` WHERE tenantId = ? AND branchId IS NOT NULL GROUP BY branchId`,
            tenantId
          )
          .catch(() => []),
        rawPrisma
          .$queryRawUnsafe(
            `SELECT branchId, COUNT(*) AS cnt FROM Employee WHERE tenantId = ? AND branchId IS NOT NULL GROUP BY branchId`,
            tenantId
          )
          .catch(() => []),
        rawPrisma
          .$queryRawUnsafe(
            `SELECT branchId, COUNT(*) AS cnt FROM Rider WHERE tenantId = ? AND branchId IS NOT NULL GROUP BY branchId`,
            tenantId
          )
          .catch(() => []),
        rawPrisma
          .$queryRawUnsafe(
            `SELECT branchId, COUNT(*) AS cnt FROM Ingredient WHERE tenantId = ? AND branchId IS NOT NULL GROUP BY branchId`,
            tenantId
          )
          .catch(() => []),
      ]);

      const adminMap = new Map<string, { id: string; name: string; email: string }>();
      for (const row of adminRows || []) {
        const bid = String(row.branchId || '');
        if (bid && !adminMap.has(bid)) {
          adminMap.set(bid, {
            id: String(row.id),
            name: String(row.name || ''),
            email: String(row.email || ''),
          });
        }
      }

      const toMap = (rows: any[]) => {
        const m = new Map<string, number>();
        for (const r of rows || []) m.set(String(r.branchId), Number(r.cnt || 0));
        return m;
      };
      const oMap = toMap(orderCounts);
      const sMap = toMap(staffCounts);
      const rMap = toMap(riderCounts);
      const iMap = toMap(ingredientCounts);

      const enriched = (branches || []).map((b: any) => {
        const admin = adminMap.get(b.id);
        return {
          ...b,
          adminId: admin?.id || null,
          adminName: admin?.name || '',
          adminEmail: admin?.email || '',
          orderCount: oMap.get(b.id) ?? 0,
          staffCount: sMap.get(b.id) ?? 0,
          riderCount: rMap.get(b.id) ?? 0,
          ingredientCount: iMap.get(b.id) ?? 0,
        };
      });

      ApiResponse.success(res, enriched, 'Admin branches retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin (Super Admin): POST /api/v1/admin/branches
   * Creates a new branch for THIS restaurant tenant and optionally creates a separate Branch Admin login.
   */
  async createBranch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const prisma = getPrismaClient() as any;
      const rawPrisma = getRawPrismaClient();
      const tenantId = getCurrentTenantId();
      if (!prisma || !rawPrisma) {
        throw new ApiError(503, 'Database unavailable.');
      }

      const name = String(req.body?.name || '').trim();
      const address = String(req.body?.address || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const city = String(req.body?.city || '').trim() || 'City Center';
      const hours = String(req.body?.hours || '').trim() || 'Daily 11:00 AM – 11:00 PM';
      const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

      if (name.length < 2) {
        throw ApiError.badRequest('Branch name must be at least 2 characters.');
      }
      if (address.length < 3) {
        throw ApiError.badRequest('Branch address is required.');
      }
      if (phone && phone.length < 6) {
        throw ApiError.badRequest('If provided, branch phone number must be at least 6 characters.');
      }

      const adminEmail = String(req.body?.adminEmail || '').trim().toLowerCase();
      const adminPassword = String(req.body?.adminPassword || '');
      const adminName = String(req.body?.adminName || '').trim() || `${name} Manager`;
      const wantsBranchAdmin = Boolean(adminEmail || adminPassword);

      if (wantsBranchAdmin) {
        if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
          throw ApiError.badRequest('Please enter a valid Branch Admin email address.');
        }
        if (adminPassword.length < 8) {
          throw ApiError.badRequest('Branch Admin password must be at least 8 characters.');
        }
        const existingUser = await findCustomerByEmail(rawPrisma, adminEmail);
        if (existingUser) {
          throw ApiError.conflict(`An account with email "${adminEmail}" already exists.`);
        }
      }

      let baseSlug = slugifyTenant(req.body?.slug || name);
      if (!baseSlug) baseSlug = `branch-${randomUUID().slice(0, 6)}`;
      let finalSlug = baseSlug;
      const slugConflict = await prisma.branch.findFirst({ where: { slug: finalSlug } });
      if (slugConflict) {
        finalSlug = `${baseSlug}-${randomUUID().slice(0, 4)}`;
      }

      const created = await prisma.branch.create({
        data: {
          name,
          slug: finalSlug,
          address,
          phone,
          city,
          hours,
          isActive,
        },
      });

      let branchAdminUser: { id: string; name: string; email: string } | null = null;
      if (wantsBranchAdmin) {
        try {
          const userRec = await createCustomerUser(rawPrisma, {
            name: adminName,
            email: adminEmail,
            phone,
            passwordHash: hashPassword(adminPassword),
            role: 'BRANCH_ADMIN',
            branchId: created.id,
            tenantId,
          });
          branchAdminUser = { id: userRec.id, name: userRec.name, email: userRec.email };
        } catch (err) {
          await prisma.branch.delete({ where: { id: created.id } }).catch(() => {});
          throw err;
        }
      }

      ApiResponse.created(
        res,
        {
          ...created,
          adminId: branchAdminUser?.id || null,
          adminName: branchAdminUser?.name || '',
          adminEmail: branchAdminUser?.email || '',
          orderCount: 0,
          staffCount: 0,
          riderCount: 0,
          ingredientCount: 0,
        },
        `Branch "${created.name}" created successfully.`
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin (Super Admin): PUT /api/v1/admin/branches/:id
   * Updates branch details, visibility, and optionally adds/updates its Branch Admin login.
   */
  async updateBranch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const prisma = getPrismaClient() as any;
      const rawPrisma = getRawPrismaClient();
      const tenantId = getCurrentTenantId();
      if (!prisma || !rawPrisma) {
        throw new ApiError(503, 'Database unavailable.');
      }

      const id = String(req.params.id || '').trim();
      const existing = await prisma.branch.findFirst({ where: { id } });
      if (!existing) {
        throw ApiError.notFound('Branch not found.');
      }

      const patch: Record<string, unknown> = {};
      if (req.body?.name !== undefined) {
        const name = String(req.body.name).trim();
        if (name.length < 2) throw ApiError.badRequest('Branch name must be at least 2 characters.');
        patch.name = name;
      }
      if (req.body?.address !== undefined) patch.address = String(req.body.address).trim();
      if (req.body?.phone !== undefined) patch.phone = String(req.body.phone).trim();
      if (req.body?.city !== undefined) patch.city = String(req.body.city).trim();
      if (req.body?.hours !== undefined) patch.hours = String(req.body.hours).trim();
      if (req.body?.isActive !== undefined) {
        const nextActive = Boolean(req.body.isActive);
        if (!nextActive && existing.isActive) {
          const activeCount = await prisma.branch.count({ where: { isActive: true } });
          if (activeCount <= 1) {
            throw ApiError.badRequest('At least one active branch is required for your restaurant.');
          }
        }
        patch.isActive = nextActive;
      }

      const updated = await prisma.branch.update({
        where: { id },
        data: patch,
      });

      // Optional Branch Admin creation or password reset
      const adminEmail = String(req.body?.adminEmail || '').trim().toLowerCase();
      const adminPassword = String(req.body?.adminPassword || '');
      const adminName = String(req.body?.adminName || '').trim() || `${updated.name} Manager`;

      const currentAdmins: any[] = await rawPrisma
        .$queryRawUnsafe(
          `SELECT id, name, email FROM \`User\` WHERE tenantId = ? AND role = 'BRANCH_ADMIN' AND branchId = ? LIMIT 1`,
          tenantId,
          id
        )
        .catch(() => []);
      let currentAdmin = currentAdmins?.[0] || null;

      if (currentAdmin && adminPassword) {
        if (adminPassword.length < 8) {
          throw ApiError.badRequest('Branch Admin password must be at least 8 characters.');
        }
        await updateCustomerPassword(rawPrisma, String(currentAdmin.id), hashPassword(adminPassword));
      } else if (!currentAdmin && (adminEmail || adminPassword)) {
        if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
          throw ApiError.badRequest('Please enter a valid Branch Admin email address.');
        }
        if (adminPassword.length < 8) {
          throw ApiError.badRequest('Branch Admin password must be at least 8 characters.');
        }
        const dup = await findCustomerByEmail(rawPrisma, adminEmail);
        if (dup) {
          throw ApiError.conflict(`An account with email "${adminEmail}" already exists.`);
        }
        const createdUser = await createCustomerUser(rawPrisma, {
          name: adminName,
          email: adminEmail,
          phone: updated.phone || '',
          passwordHash: hashPassword(adminPassword),
          role: 'BRANCH_ADMIN',
          branchId: id,
          tenantId,
        });
        currentAdmin = { id: createdUser.id, name: createdUser.name, email: createdUser.email };
      }

      ApiResponse.success(
        res,
        {
          ...updated,
          adminId: currentAdmin?.id || null,
          adminName: currentAdmin?.name || '',
          adminEmail: currentAdmin?.email || '',
        },
        `Branch "${updated.name}" updated successfully.`
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin (Super Admin): DELETE /api/v1/admin/branches/:id
   */
  async deleteBranch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const prisma = getPrismaClient() as any;
      if (!prisma) throw new ApiError(503, 'Database unavailable.');

      const id = String(req.params.id || '').trim();
      const existing = await prisma.branch.findFirst({ where: { id } });
      if (!existing) {
        throw ApiError.notFound('Branch not found.');
      }

      const totalCount = await prisma.branch.count();
      if (totalCount <= 1) {
        throw ApiError.badRequest('Cannot delete the only branch of your restaurant.');
      }
      if (existing.isActive) {
        const activeCount = await prisma.branch.count({ where: { isActive: true } });
        if (activeCount <= 1) {
          throw ApiError.badRequest('Activate another branch before deleting the last active branch.');
        }
      }

      await prisma.branch.delete({ where: { id } });
      ApiResponse.success(res, { id }, `Branch "${existing.name}" deleted.`);
    } catch (error) {
      next(error);
    }
  }
}

export const branchController = new BranchController();
