import { getPrismaClient } from '../config/database.js';
import { ApiError } from '../utils/ApiError.js';
import { saveBase64Image } from '../utils/image.util.js';

export class CuisineRepository {
  private get prisma(): any {
    return getPrismaClient();
  }

  async findAll() {
    if (!this.prisma) return [{ id: 'korean-default', name: 'Korean Kitchen', slug: 'korean', displayOrder: 1, isActive: true }];
    return this.prisma.cuisine.findMany({
      orderBy: { displayOrder: 'asc' },
    });
  }

  async findActive() {
    if (!this.prisma) return [{ id: 'korean-default', name: 'Korean Kitchen', slug: 'korean', displayOrder: 1, isActive: true }];
    return this.prisma.cuisine.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
    });
  }

  async findById(id: string) {
    if (!this.prisma) return { id, name: 'Korean Kitchen', slug: 'korean' };
    return this.prisma.cuisine.findUnique({ where: { id } });
  }

  async findBySlug(slug: string) {
    if (!this.prisma) return { id: 'korean-default', name: 'Korean Kitchen', slug: 'korean' };
    return this.prisma.cuisine.findUnique({ where: { slug } });
  }

  async create(data: {
    name: string;
    slug?: string;
    imageUrl?: string;
    displayOrder?: number;
    isActive?: boolean;
  }) {
    const slug = data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    try {
      const savedImageUrl = await saveBase64Image(data.imageUrl, 'cuisine');
      if (!this.prisma) return { id: 'korean-default', ...data, slug, imageUrl: savedImageUrl, createdAt: new Date(), updatedAt: new Date() } as any;
      return await this.prisma.cuisine.create({
        data: {
          name: data.name,
          slug,
          imageUrl: savedImageUrl || null,
          displayOrder: Number(data.displayOrder) || 0,
          isActive: data.isActive ?? true,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002' || String(err?.message).includes('Unique constraint')) {
        throw new ApiError(400, `A cuisine with the name "${data.name}" already exists.`);
      }
      if (err?.code === 'P2000' || String(err?.message).includes('too long')) {
        throw new ApiError(400, 'Image URL or text entry is too long.');
      }
      throw new ApiError(400, 'Failed to create cuisine. Please verify your entries.');
    }
  }

  async update(id: string, data: {
    name?: string;
    slug?: string;
    imageUrl?: string;
    displayOrder?: number;
    isActive?: boolean;
  }) {
    try {
      const updateData: any = { ...data };
      if (data.name && data.name.trim()) {
        updateData.slug = (data.slug || data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      } else if (data.slug) {
        updateData.slug = data.slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      }
      if (data.imageUrl !== undefined) {
        updateData.imageUrl = (await saveBase64Image(data.imageUrl, 'cuisine')) || null;
      }
      if (!this.prisma) return { id, ...updateData, updatedAt: new Date() } as any;
      return await this.prisma.cuisine.update({
        where: { id },
        data: updateData,
      });
    } catch (err: any) {
      if (err?.code === 'P2002' || String(err?.message).includes('Unique constraint')) {
        throw new ApiError(400, 'A cuisine with this name already exists.');
      }
      if (err?.code === 'P2000' || String(err?.message).includes('too long')) {
        throw new ApiError(400, 'Image URL or text entry is too long.');
      }
      throw new ApiError(400, 'Failed to update cuisine. Please check your data.');
    }
  }

  async delete(id: string) {
    try {
      if (!this.prisma) return true;
      return await this.prisma.cuisine.delete({ where: { id } });
    } catch (err: any) {
      if (err?.code === 'P2003' || String(err?.message).includes('Foreign key')) {
        throw new ApiError(400, 'Cannot delete this cuisine because it contains active categories or menu items.');
      }
      throw new ApiError(400, 'Failed to delete cuisine.');
    }
  }
}
