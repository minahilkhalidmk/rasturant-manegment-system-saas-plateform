import { CuisineRepository } from '../repositories/cuisine.repository.js';
import { ApiError } from '../utils/ApiError.js';
import { clampInt } from '../utils/numbers.js';

export class CuisineService {
  private repo = new CuisineRepository();

  async getAllCuisines() {
    return this.repo.findAll();
  }

  async getActiveCuisines() {
    return this.repo.findActive();
  }

  async getCuisineById(id: string) {
    return this.repo.findById(id);
  }

  async createCuisine(data: {
    name: string;
    slug?: string;
    imageUrl?: string;
    displayOrder?: number;
    isActive?: boolean;
  }) {
    if (!data.name || !data.name.trim()) {
      throw new ApiError(400, 'Cuisine name is required.');
    }

    const all = await this.repo.findAll();
    const duplicate = all.find(
      (c: any) => c.name.trim().toLowerCase() === data.name.trim().toLowerCase()
    );
    if (duplicate) {
      throw new ApiError(400, `A cuisine named "${data.name.trim()}" already exists. Please choose a different name.`);
    }

    return this.repo.create({
      ...data,
      displayOrder: clampInt(data.displayOrder ?? 1, 1),
    });
  }

  async updateCuisine(id: string, data: {
    name?: string;
    slug?: string;
    imageUrl?: string;
    displayOrder?: number;
    isActive?: boolean;
  }) {
    if (data.name && data.name.trim()) {
      const all = await this.repo.findAll();
      const duplicate = all.find(
        (c: any) => c.id !== id && c.name.trim().toLowerCase() === data.name!.trim().toLowerCase()
      );
      if (duplicate) {
        throw new ApiError(400, `A cuisine named "${data.name.trim()}" already exists. Please choose a different name.`);
      }
      // Automatically synchronize slug with the updated name
      data.slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    } else if (data.slug) {
      data.slug = data.slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }

    if (data.displayOrder !== undefined) {
      data.displayOrder = clampInt(data.displayOrder, 1);
    }

    return this.repo.update(id, data);
  }

  async toggleActive(id: string) {
    const cuisine = await this.repo.findById(id);
    if (!cuisine) throw new ApiError(404, 'Cuisine not found');
    return this.repo.update(id, { isActive: !cuisine.isActive });
  }

  async deleteCuisine(id: string) {
    return this.repo.delete(id);
  }
}
