import { Request, Response, NextFunction } from 'express';
import { staffService } from '../services/staff.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { AuthedRequest } from '../middlewares/auth.middleware.js';
import { denyIfWrongBranch, requireWriteBranchId, scopedBranchId, isSuperAdmin } from '../utils/branch-scope.js';

export class StaffController {
  // Roles
  async getRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const roles = await staffService.getRoles();
      ApiResponse.success(res, roles, 'Staff roles retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const role = await staffService.createRole(req.body);
      ApiResponse.created(res, role, 'Staff role created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const role = await staffService.updateRole(id, req.body);
      ApiResponse.success(res, role, 'Staff role updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      await staffService.deleteRole(id);
      ApiResponse.success(res, null, 'Staff role deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  // Employees
  async getEmployees(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const employees = await staffService.getEmployees(scopedBranchId(req));
      ApiResponse.success(res, employees, 'Employees retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createEmployee(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const employee = await staffService.createEmployee({
        ...req.body,
        branchId: requireWriteBranchId(req),
      });
      ApiResponse.created(res, employee, 'Employee record created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateEmployee(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const current = await staffService.getEmployeeById(req.params.id as string);
      denyIfWrongBranch(req, current.branchId);
      const { branchId: _ignored, ...safeBody } = req.body || {};
      const employee = await staffService.updateEmployee(req.params.id as string, isSuperAdmin(req.auth?.role) ? req.body : safeBody);
      ApiResponse.success(res, employee, 'Employee record updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteEmployee(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const current = await staffService.getEmployeeById(req.params.id as string);
      denyIfWrongBranch(req, current.branchId);
      await staffService.deleteEmployee(req.params.id as string);
      ApiResponse.success(res, null, 'Employee record deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  // Work Logging & Payroll
  async logWorkHours(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const record = await staffService.logWorkHours(req.body);
      ApiResponse.created(res, record, 'Work hours logged and wage calculated');
    } catch (error) {
      next(error);
    }
  }

  async getPayrollSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { employeeId, isPaid, startDate, endDate } = req.query;
      const summary = await staffService.getPayrollSummary({
        employeeId: employeeId as string,
        isPaid: isPaid !== undefined ? isPaid === 'true' : undefined,
        startDate: startDate as string,
        endDate: endDate as string,
        branchId: scopedBranchId(req as AuthedRequest),
      });
      ApiResponse.success(res, summary, 'Payroll summary retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async markPayrollPaid(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { paymentMethod, notes } = req.body;
      const paidBy = req.auth?.name || req.auth?.email || 'Admin';
      const record = await staffService.markPayrollPaid(id, paymentMethod, notes, paidBy);
      ApiResponse.success(res, record, 'Payroll payment recorded');
    } catch (error) {
      next(error);
    }
  }
}

export const staffController = new StaffController();
