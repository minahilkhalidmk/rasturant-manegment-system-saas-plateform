import { getPrismaClient } from '../../config/database.js';

const prisma: any = new Proxy({} as any, {
  get(_target, prop) {
    const client = getPrismaClient();
    if (!client) throw new Error('Database client not connected');
    return (client as any)[prop];
  },
});

export interface CreateRiderDto {
  branchId: string;
  fullName: string;
  phone: string;
  vehicleType?: string;
  status?: string;
  notes?: string;
}

export class RiderMysqlRepository {
  async findAll(branchId?: string) {
    return prisma.rider.findMany({
      where: branchId ? { branchId } : {},
      include: { branch: { select: { id: true, name: true, slug: true } } },
      orderBy: { fullName: 'asc' },
    });
  }

  async findById(id: string) {
    return prisma.rider.findUnique({
      where: { id },
      include: { branch: { select: { id: true, name: true, slug: true } } },
    });
  }

  async create(data: CreateRiderDto) {
    return prisma.rider.create({
      data: {
        branchId: data.branchId,
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        vehicleType: data.vehicleType || 'SCOOTER',
        status: data.status || 'ACTIVE',
        notes: data.notes || null,
      },
      include: { branch: { select: { id: true, name: true, slug: true } } },
    });
  }

  async update(id: string, data: Partial<CreateRiderDto>) {
    return prisma.rider.update({
      where: { id },
      data: {
        ...(data.branchId && { branchId: data.branchId }),
        ...(data.fullName && { fullName: data.fullName.trim() }),
        ...(data.phone && { phone: data.phone.trim() }),
        ...(data.vehicleType && { vehicleType: data.vehicleType }),
        ...(data.status && { status: data.status }),
        ...(data.notes !== undefined && { notes: data.notes || null }),
      },
      include: { branch: { select: { id: true, name: true, slug: true } } },
    });
  }

  async delete(id: string) {
    return prisma.rider.delete({ where: { id } });
  }
}

export const riderMysqlRepository = new RiderMysqlRepository();
