import { staffMysqlRepository, StaffMysqlRepository, CreateStaffRoleDto, CreateEmployeeDto, LogHoursDto } from '../repositories/mysql/staff.mysql.repository.js';
import { ApiError } from '../utils/ApiError.js';

export class StaffService {
  constructor(private repo: StaffMysqlRepository = staffMysqlRepository) {
    this.repo.seedDefaultRolesAndStaff().catch(() => {});
  }

  // Roles
  async getRoles() {
    return this.repo.findAllRoles();
  }

  async createRole(data: CreateStaffRoleDto) {
    if (!data.title) throw ApiError.badRequest('Role title is required');
    return this.repo.createRole(data);
  }

  async updateRole(id: string, data: Partial<CreateStaffRoleDto>) {
    const existing = await this.repo.findRoleById(id);
    if (!existing) throw ApiError.notFound('Staff role not found');
    return this.repo.updateRole(id, data);
  }

  async deleteRole(id: string) {
    const existing = await this.repo.findRoleById(id);
    if (!existing) throw ApiError.notFound('Staff role not found');
    return this.repo.deleteRole(id);
  }

  // Employees
  async getEmployees(branchId?: string) {
    return this.repo.findAllEmployees(branchId);
  }

  async getEmployeeById(id: string) {
    const existing = await this.repo.findEmployeeById(id);
    if (!existing) throw ApiError.notFound('Employee record not found');
    return existing;
  }

  private sanitizePhone(phone?: string): string {
    if (!phone) return '';
    return phone.replace(/[^0-9]/g, '');
  }

  async createEmployee(data: CreateEmployeeDto) {
    if (!data.fullName || !data.fullName.trim() || !data.roleId) {
      throw ApiError.badRequest('Full name and staff role are required');
    }
    if (!data.phone || !data.phone.trim()) {
      throw ApiError.badRequest('Employee contact phone number is required');
    }

    if (data.hireDate) {
      const selected = new Date(data.hireDate);
      if (selected.getFullYear() < 2010) {
        throw ApiError.badRequest('Hire date year cannot be before 2010');
      }
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (selected.getTime() > today.getTime()) {
        throw ApiError.badRequest('Hire date cannot exceed current date');
      }
    }

    const employees = await this.repo.findAllEmployees(data.branchId);

    // Check 1: Duplicate Full Name (Case-Insensitive)
    const existingName = employees.find((e: any) => e.fullName.trim().toLowerCase() === data.fullName.trim().toLowerCase());
    if (existingName) {
      throw ApiError.badRequest(`An employee named '${data.fullName.trim()}' already exists in the system.`);
    }

    // Check 2: Duplicate Contact Phone Number
    const newPhoneDigits = this.sanitizePhone(data.phone);
    if (newPhoneDigits.length > 0) {
      const existingPhone = employees.find((e: any) => this.sanitizePhone(e.phone) === newPhoneDigits);
      if (existingPhone) {
        throw ApiError.badRequest(`An employee with phone number '${data.phone.trim()}' already exists in the system.`);
      }
    }

    return this.repo.createEmployee(data);
  }

  async updateEmployee(id: string, data: Partial<CreateEmployeeDto>) {
    const existing = await this.repo.findEmployeeById(id);
    if (!existing) throw ApiError.notFound('Employee record not found');

    const employees = await this.repo.findAllEmployees(data.branchId || existing.branchId);

    // Check 1: Duplicate Full Name on update
    if (data.fullName && data.fullName.trim()) {
      const nameToCompare = data.fullName.trim().toLowerCase();
      const duplicateName = employees.find((e: any) => e.id !== id && e.fullName.trim().toLowerCase() === nameToCompare);
      if (duplicateName) {
        throw ApiError.badRequest(`An employee named '${data.fullName.trim()}' already exists in the system.`);
      }
    }

    // Check 2: Duplicate Phone Number on update
    if (data.phone && data.phone.trim()) {
      const updatePhoneDigits = this.sanitizePhone(data.phone);
      if (updatePhoneDigits.length > 0) {
        const duplicatePhone = employees.find((e: any) => e.id !== id && this.sanitizePhone(e.phone) === updatePhoneDigits);
        if (duplicatePhone) {
          throw ApiError.badRequest(`An employee with phone number '${data.phone.trim()}' already exists in the system.`);
        }
      }
    }

    if (data.hireDate) {
      const selected = new Date(data.hireDate);
      if (selected.getFullYear() < 2010) {
        throw ApiError.badRequest('Hire date year cannot be before 2010');
      }
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (selected.getTime() > today.getTime()) {
        throw ApiError.badRequest('Hire date cannot exceed current date');
      }
    }

    return this.repo.updateEmployee(id, data);
  }

  async deleteEmployee(id: string) {
    const existing = await this.repo.findEmployeeById(id);
    if (!existing) throw ApiError.notFound('Employee record not found');
    return this.repo.deleteEmployee(id);
  }

  // Work Logging & Payroll
  async logWorkHours(data: LogHoursDto) {
    if (!data.employeeId || data.hoursWorked === undefined) {
      throw ApiError.badRequest('Employee ID and hours worked are required');
    }
    if (data.hoursWorked < 0) {
      throw ApiError.badRequest('Hours worked cannot be negative');
    }
    if (Number(data.bonus || 0) < 0 || Number(data.deductions || 0) < 0) {
      throw ApiError.badRequest('Bonus and deduction values cannot be negative');
    }

    const emp = await this.repo.findEmployeeById(data.employeeId);
    if (!emp) throw ApiError.notFound('Employee record not found');

    const targetDate = data.date ? new Date(data.date) : new Date();
    if (targetDate.getFullYear() < 2010) {
      throw ApiError.badRequest('Work log date year cannot be before 2010');
    }
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (targetDate.getTime() > today.getTime()) {
      throw ApiError.badRequest('Work log date cannot exceed current date');
    }
    const existingLog = await this.repo.findWorkLogForEmployeeOnDate(data.employeeId, targetDate);

    if (existingLog) {
      const dateStr = targetDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      if (existingLog.isPaid) {
        throw ApiError.badRequest(`Work hours for ${emp.fullName} on ${dateStr} have already been logged and paid out.`);
      }
      throw ApiError.badRequest(`Work hours for ${emp.fullName} on ${dateStr} have already been logged.`);
    }

    return this.repo.logWorkHours(data);
  }

  async getPayrollSummary(filters?: {
    employeeId?: string;
    isPaid?: boolean;
    startDate?: string;
    endDate?: string;
    branchId?: string;
  }) {
    return this.repo.getPayrollSummary(filters);
  }

  async markPayrollPaid(id: string, paymentMethod?: string, notes?: string, paidBy?: string) {
    const record = await this.repo.findPayrollRecordById(id);
    if (!record) throw ApiError.notFound('Payroll record not found');

    if (record.isPaid) {
      throw ApiError.badRequest(`This payroll record for ${record.employee?.fullName || 'employee'} has already been marked as paid.`);
    }

    // Check 24-hour payout cooldown to prevent duplicate / immediate double payouts for the same employee
    const lastPaid = await this.repo.findLastPaidRecordForEmployee(record.employeeId);
    if (lastPaid && lastPaid.paidAt) {
      const hoursSincePaid = (Date.now() - new Date(lastPaid.paidAt).getTime()) / (1000 * 60 * 60);
      if (hoursSincePaid < 24) {
        const empName = record.employee?.fullName || 'Employee';
        const hoursRemaining = Math.ceil(24 - hoursSincePaid);
        throw ApiError.badRequest(
          `Employee '${empName}' received a payout ${Math.round(hoursSincePaid * 10) / 10} hours ago. The next payout can only be issued after 24 hours (in ~${hoursRemaining}h).`
        );
      }
    }

    return this.repo.markPayrollPaid(id, paymentMethod, notes, paidBy);
  }
}

export const staffService = new StaffService();
