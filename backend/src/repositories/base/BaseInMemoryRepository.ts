import { v4 as uuidv4 } from 'uuid';
import { BaseEntity } from '../../types/entity.types.js';
import { QueryOptions, PaginatedResult } from '../../types/api.types.js';
import { IRepository } from './IRepository.js';

/**
 * Abstract Generic In-Memory Repository Implementation
 * Provides standard thread-safe memory storage with deep cloning to prevent reference mutations.
 */
export abstract class BaseInMemoryRepository<T extends BaseEntity> implements IRepository<T> {
  protected items: Map<string, T> = new Map();

  /**
   * Helper for deep cloning entities to avoid external reference mutation
   */
  protected clone(entity: T): T {
    return JSON.parse(JSON.stringify(entity), (key, value) => {
      // Re-hydrate Date objects
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
        return new Date(value);
      }
      return value;
    });
  }

  /**
   * Create a new entity
   */
  async create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'> & Partial<BaseEntity>): Promise<T> {
    const now = new Date();
    const id = data.id || uuidv4();

    const newEntity: T = {
      ...(data as any),
      id,
      createdAt: data.createdAt ? new Date(data.createdAt) : now,
      updatedAt: data.updatedAt ? new Date(data.updatedAt) : now,
    };

    this.items.set(id, newEntity);
    return this.clone(newEntity);
  }

  /**
   * Find entity by ID
   */
  async findById(id: string): Promise<T | null> {
    const item = this.items.get(id);
    if (!item) return null;
    return this.clone(item);
  }

  /**
   * Retrieve all entities with pagination, sorting, and filter support
   */
  async findAll(options: QueryOptions<T> = {}): Promise<PaginatedResult<T>> {
    const allItems = Array.from(this.items.values());
    return this.applyPaginationAndSort(allItems, options);
  }

  /**
   * Update entity by ID
   */
  async update(id: string, updates: Partial<Omit<T, 'id' | 'createdAt'>>): Promise<T | null> {
    const existing = this.items.get(id);
    if (!existing) return null;

    const updatedEntity: T = {
      ...existing,
      ...updates,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    };

    this.items.set(id, updatedEntity);
    return this.clone(updatedEntity);
  }

  /**
   * Delete entity by ID
   */
  async delete(id: string): Promise<boolean> {
    return this.items.delete(id);
  }

  /**
   * Query entities matching a predicate function
   */
  async query(predicate: (item: T) => boolean, options: QueryOptions<T> = {}): Promise<PaginatedResult<T>> {
    const matched = Array.from(this.items.values()).filter(predicate);
    return this.applyPaginationAndSort(matched, options);
  }

  /**
   * Find single entity matching a predicate
   */
  async findOne(predicate: (item: T) => boolean): Promise<T | null> {
    for (const item of this.items.values()) {
      if (predicate(item)) {
        return this.clone(item);
      }
    }
    return null;
  }

  /**
   * Count total items
   */
  async count(predicate?: (item: T) => boolean): Promise<number> {
    if (!predicate) {
      return this.items.size;
    }
    let matchCount = 0;
    for (const item of this.items.values()) {
      if (predicate(item)) {
        matchCount++;
      }
    }
    return matchCount;
  }

  /**
   * Internal helper to apply sorting and pagination to list results
   */
  protected applyPaginationAndSort(itemList: T[], options: QueryOptions<T>): PaginatedResult<T> {
    let result = [...itemList];

    // Sorting
    if (options.sortBy) {
      const sortKey = options.sortBy as keyof T;
      const order = options.sortOrder === 'asc' ? 1 : -1;
      result.sort((a, b) => {
        const valA = a[sortKey];
        const valB = b[sortKey];
        if (valA < valB) return -1 * order;
        if (valA > valB) return 1 * order;
        return 0;
      });
    } else {
      // Default sort: latest updated first
      result.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    const page = options.page && options.page > 0 ? options.page : 1;
    const limit = options.limit && options.limit > 0 ? options.limit : 50;
    const total = result.length;
    const totalPages = Math.ceil(total / limit) || 1;

    const startIndex = (page - 1) * limit;
    const paginatedItems = result.slice(startIndex, startIndex + limit).map(item => this.clone(item));

    return {
      items: paginatedItems,
      total,
      page,
      limit,
      totalPages,
    };
  }
}
