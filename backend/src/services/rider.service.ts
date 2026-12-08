import { riderMysqlRepository, RiderMysqlRepository, CreateRiderDto } from '../repositories/mysql/rider.mysql.repository.js';
import { ApiError } from '../utils/ApiError.js';

export class RiderService {
  constructor(private repo: RiderMysqlRepository = riderMysqlRepository) {}

  private sanitizePhone(phone?: string): string {
    if (!phone) return '';
    return phone.replace(/[^0-9]/g, '');
  }

  async getRiders(branchId?: string) {
    return this.repo.findAll(branchId);
  }

  async getRiderById(id: string) {
    const rider = await this.repo.findById(id);
    if (!rider) throw ApiError.notFound('Rider not found');
    return rider;
  }

  async createRider(data: CreateRiderDto) {
    if (!data.fullName?.trim() || !data.phone?.trim()) {
      throw ApiError.badRequest('Rider full name and phone number are required');
    }
    if (!data.branchId) {
      throw ApiError.badRequest('Please select a branch for this rider');
    }

    const riders = await this.repo.findAll(data.branchId);
    const name = data.fullName.trim().toLowerCase();
    if (riders.find((r: any) => r.fullName.trim().toLowerCase() === name)) {
      throw ApiError.badRequest(`A rider named '${data.fullName.trim()}' already exists at this branch.`);
    }
    const phone = this.sanitizePhone(data.phone);
    if (phone && riders.find((r: any) => this.sanitizePhone(r.phone) === phone)) {
      throw ApiError.badRequest(`A rider with phone number '${data.phone.trim()}' already exists at this branch.`);
    }

    return this.repo.create(data);
  }

  async updateRider(id: string, data: Partial<CreateRiderDto>) {
    const existing = await this.getRiderById(id);
    const branchId = data.branchId || existing.branchId;
    const riders = await this.repo.findAll(branchId);

    if (data.fullName?.trim()) {
      const name = data.fullName.trim().toLowerCase();
      if (riders.find((r: any) => r.id !== id && r.fullName.trim().toLowerCase() === name)) {
        throw ApiError.badRequest(`A rider named '${data.fullName.trim()}' already exists at this branch.`);
      }
    }
    if (data.phone?.trim()) {
      const phone = this.sanitizePhone(data.phone);
      if (phone && riders.find((r: any) => r.id !== id && this.sanitizePhone(r.phone) === phone)) {
        throw ApiError.badRequest(`A rider with phone number '${data.phone.trim()}' already exists at this branch.`);
      }
    }

    return this.repo.update(id, data);
  }

  async deleteRider(id: string) {
    await this.getRiderById(id);
    return this.repo.delete(id);
  }
}

export const riderService = new RiderService();
