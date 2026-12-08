import { Request, Response } from 'express';
import { ReportService } from '../services/report.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { catchAsync } from './base.controller.js';
import { AuthedRequest } from '../middlewares/auth.middleware.js';
import { scopedBranchId } from '../utils/branch-scope.js';

export class ReportController {
  constructor(private reportService: ReportService) {}

  /**
   * GET /api/v1/admin/dashboard/stats
   */
  public getDashboardStats = catchAsync(async (req: Request, res: Response) => {
    const stats = await this.reportService.getDashboardStats(scopedBranchId(req as AuthedRequest));
    return ApiResponse.success(res, stats, 'Admin dashboard statistics fetched successfully');
  });

  /**
   * GET /api/v1/admin/reports/sales
   */
  public getSalesReport = catchAsync(async (req: Request, res: Response) => {
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    const report = await this.reportService.getSalesReport(startDate, endDate, scopedBranchId(req as AuthedRequest));
    return ApiResponse.success(res, report, 'Sales and top-selling products report fetched successfully');
  });

  /**
   * GET /api/v1/admin/reports/riders
   */
  public getRiderPerformance = catchAsync(async (req: Request, res: Response) => {
    const report = await this.reportService.getRiderPerformance(scopedBranchId(req as AuthedRequest));
    return ApiResponse.success(res, report, 'Rider delivery and COD collection report fetched successfully');
  });
}
