import { getPrismaClient } from '../../config/database.js';

const prisma: any = new Proxy({} as any, {
  get(_target, prop) {
    const client = getPrismaClient();
    if (!client) throw new Error('Database client not connected');
    return client[prop];
  },
});

export interface CreateStaffRoleDto {
  title: string;
  defaultHourlyRate?: number;
  description?: string;
}

export interface CreateEmployeeDto {
  roleId: string;
  branchId?: string;
  fullName: string;
  phone: string;
  hourlyRate?: number;
  assignedShiftHours?: number;
  status?: string;
  hireDate?: string;
}

export interface LogHoursDto {
  employeeId: string;
  date?: string;
  hoursWorked: number;
  hourlyRateApplied?: number;
  bonus?: number;
  deductions?: number;
  notes?: string;
}

export class StaffMysqlRepository {
  // --- STAFF ROLES CRUD ---

  async findAllRoles() {
    return prisma.staffRole.findMany({
      orderBy: { title: 'asc' },
      include: { _count: { select: { employees: true } } },
    });
  }

  async findRoleById(id: string) {
    return prisma.staffRole.findUnique({ where: { id } });
  }

  async createRole(data: CreateStaffRoleDto) {
    return prisma.staffRole.create({
      data: {
        title: data.title,
        defaultHourlyRate: data.defaultHourlyRate ?? 15.0,
        description: data.description,
      },
    });
  }

  async updateRole(id: string, data: Partial<CreateStaffRoleDto>) {
    return prisma.staffRole.update({
      where: { id },
      data,
    });
  }

  async deleteRole(id: string) {
    return prisma.staffRole.delete({ where: { id } });
  }

  // --- EMPLOYEES CRUD ---

  async findAllEmployees(branchId?: string) {
    return prisma.employee.findMany({
      where: branchId ? { branchId } : {},
      include: { role: true, branch: { select: { id: true, name: true, slug: true } } },
      orderBy: { fullName: 'asc' },
    });
  }

  async findEmployeeById(id: string) {
    return prisma.employee.findUnique({
      where: { id },
      include: { role: true, branch: { select: { id: true, name: true, slug: true } } },
    });
  }

  async createEmployee(data: CreateEmployeeDto) {
    let hourlyRate = data.hourlyRate;
    if (!hourlyRate && data.roleId) {
      const role = await prisma.staffRole.findUnique({ where: { id: data.roleId } });
      if (role) hourlyRate = role.defaultHourlyRate;
    }

    return prisma.employee.create({
      data: {
        roleId: data.roleId,
        branchId: data.branchId || null,
        fullName: data.fullName,
        phone: data.phone,
        hourlyRate: hourlyRate ?? 15.0,
        assignedShiftHours: data.assignedShiftHours ?? 8.0,
        status: data.status || 'ACTIVE',
        hireDate: data.hireDate ? new Date(data.hireDate) : new Date(),
      },
      include: { role: true, branch: { select: { id: true, name: true, slug: true } } },
    });
  }

  async updateEmployee(id: string, data: Partial<CreateEmployeeDto>) {
    return prisma.employee.update({
      where: { id },
      data: {
        ...(data.roleId && { roleId: data.roleId }),
        ...(data.branchId !== undefined && { branchId: data.branchId || null }),
        ...(data.fullName && { fullName: data.fullName }),
        ...(data.phone && { phone: data.phone }),
        ...(data.hourlyRate !== undefined && { hourlyRate: Number(data.hourlyRate) }),
        ...(data.assignedShiftHours !== undefined && { assignedShiftHours: Number(data.assignedShiftHours) }),
        ...(data.status && { status: data.status }),
        ...(data.hireDate && { hireDate: new Date(data.hireDate) }),
      },
      include: { role: true, branch: { select: { id: true, name: true, slug: true } } },
    });
  }

  async deleteEmployee(id: string) {
    return prisma.employee.delete({ where: { id } });
  }

  // --- WORK LOGGING & PAYROLL ---

  async logWorkHours(data: LogHoursDto) {
    const employee = await prisma.employee.findUnique({ where: { id: data.employeeId } });
    if (!employee) throw new Error('Employee not found');

    const rate = data.hourlyRateApplied !== undefined ? Math.max(0, Number(data.hourlyRateApplied)) : employee.hourlyRate;
    const hours = Math.max(0, Number(data.hoursWorked));
    const bonus = Math.max(0, Number(data.bonus || 0));
    const deductions = Math.max(0, Number(data.deductions || 0));

    const baseAmount = hours * rate;
    const netPayable = Math.max(0, Math.round((baseAmount + bonus - deductions) * 100) / 100);

    return prisma.payrollRecord.create({
      data: {
        employeeId: data.employeeId,
        date: data.date ? new Date(data.date) : new Date(),
        hoursWorked: hours,
        hourlyRateApplied: rate,
        totalAmountCalculated: Math.round(baseAmount * 100) / 100,
        bonus,
        deductions,
        netPayable,
        isPaid: false,
        notes: data.notes,
      },
      include: { employee: { include: { role: true } } },
    });
  }

  async getPayrollSummary(filters?: {
    employeeId?: string;
    isPaid?: boolean;
    startDate?: string;
    endDate?: string;
    branchId?: string;
  }) {
    const where: any = {};
    if (filters?.employeeId) where.employeeId = filters.employeeId;
    if (filters?.isPaid !== undefined) where.isPaid = filters.isPaid;
    if (filters?.branchId) where.employee = { branchId: filters.branchId };

    if (filters?.startDate || filters?.endDate) {
      where.date = {};
      if (filters.startDate) where.date.gte = new Date(filters.startDate);
      if (filters.endDate) {
        const end = new Date(filters.endDate);
        end.setHours(23, 59, 59, 999);
        where.date.lte = end;
      }
    }

    return prisma.payrollRecord.findMany({
      where,
      include: { employee: { include: { role: true } } },
      orderBy: { date: 'desc' },
    });
  }

  async findPayrollRecordById(id: string) {
    return prisma.payrollRecord.findUnique({
      where: { id },
      include: { employee: { include: { role: true } } },
    });
  }

  async findLastPaidRecordForEmployee(employeeId: string) {
    return prisma.payrollRecord.findFirst({
      where: { employeeId, isPaid: true },
      orderBy: { paidAt: 'desc' },
      include: { employee: { include: { role: true } } },
    });
  }

  async findWorkLogForEmployeeOnDate(employeeId: string, date: Date) {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return prisma.payrollRecord.findFirst({
      where: {
        employeeId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: { employee: { include: { role: true } } },
    });
  }

  async markPayrollPaid(id: string, paymentMethod?: string, notes?: string, paidBy?: string) {
    const record = await this.findPayrollRecordById(id);
    const method = String(paymentMethod || 'CASH').trim() || 'CASH';
    const extra = [
      `Paid ${method}`,
      record ? `£${Number(record.netPayable).toFixed(2)}` : '',
      paidBy ? `by ${paidBy}` : '',
      notes?.trim() || '',
    ]
      .filter(Boolean)
      .join(' · ');
    const combinedNotes = [record?.notes, extra].filter(Boolean).join('\n');
    const data: Record<string, unknown> = {
      isPaid: true,
      paidAt: new Date(),
      paymentMethod: method,
      notes: combinedNotes || null,
    };

    try {
      return await prisma.payrollRecord.update({
        where: { id },
        data: { ...data, paidBy: paidBy || null },
        include: { employee: { include: { role: true } } },
      });
    } catch {
      return prisma.payrollRecord.update({
        where: { id },
        data,
        include: { employee: { include: { role: true } } },
      });
    }
  }

  async seedDefaultRolesAndStaff() {
    const existingRoles = await prisma.staffRole.findMany();
    if (existingRoles.length > 0) return;

    const rolesData = [
      { title: 'Head Chef', defaultHourlyRate: 25.0, description: 'Leads kitchen cooking and menu execution' },
      { title: 'Sous Chef / Cook', defaultHourlyRate: 18.0, description: 'Assists with grilling and stir-fry prep' },
      { title: 'Waitstaff / Server', defaultHourlyRate: 12.0, description: 'Takes customer orders and services dine-in tables' },
      { title: 'Delivery Rider', defaultHourlyRate: 14.0, description: 'Delivers orders on motorbikes to customer addresses' },
      { title: 'Kitchen Helper / Cleaner', defaultHourlyRate: 11.0, description: 'Maintains hygiene, dishwashing and kitchen cleanup' },
    ];

    const createdRoles = [];
    for (const r of rolesData) {
      const created = await prisma.staffRole.create({ data: r });
      createdRoles.push(created);
    }

    const employeeData = [
      { roleId: createdRoles[0].id, fullName: 'Master Chef Park', phone: '+923001112233', hourlyRate: 25.0, assignedShiftHours: 8 },
      { roleId: createdRoles[1].id, fullName: 'Kim Seung', phone: '+923002223344', hourlyRate: 18.0, assignedShiftHours: 8 },
      { roleId: createdRoles[2].id, fullName: 'Ali Raza', phone: '+923003334455', hourlyRate: 12.0, assignedShiftHours: 6 },
      { roleId: createdRoles[3].id, fullName: 'Usman Tariq', phone: '+923004445566', hourlyRate: 14.0, assignedShiftHours: 8 },
      { roleId: createdRoles[4].id, fullName: 'Bilal Ahmad', phone: '+923005556677', hourlyRate: 11.0, assignedShiftHours: 8 },
    ];

    for (const emp of employeeData) {
      await prisma.employee.create({ data: emp });
    }
  }
}

export const staffMysqlRepository = new StaffMysqlRepository();
