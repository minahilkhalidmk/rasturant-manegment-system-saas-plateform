import { BaseEntity } from '../../types/entity.types.js';
import { QueryOptions, PaginatedResult } from '../../types/api.types.js';

/**
 * Generic Repository Interface
 * Decouples data access implementation from controllers and services.
 * Can be swapped with Prisma, TypeORM, Mongoose, or Knex seamlessly later.
 */
export interface IRepository<T extends BaseEntity> {
  /**
   * Create a new entity item
   */
  create(item: Omit<T, 'id' | 'createdAt' | 'updatedAt'> & Partial<BaseEntity>): Promise<T>;

  /**
   * Find an entity by its unique ID
   */
  findById(id: string): Promise<T | null>;

  /**
   * Retrieve all entities with optional pagination, sorting, and search filtering
   */
  findAll(options?: QueryOptions<T>): Promise<PaginatedResult<T>>;

  /**
   * Update an existing entity by ID
   */
  update(id: string, updates: Partial<Omit<T, 'id' | 'createdAt'>>): Promise<T | null>;

  /**
   * Delete an entity by ID
   */
  delete(id: string): Promise<boolean>;

  /**
   * Query entities using a custom predicate function or search criteria
   */
  query(predicate: (item: T) => boolean, options?: QueryOptions<T>): Promise<PaginatedResult<T>>;

  /**
   * Find one entity matching a predicate
   */
  findOne(predicate: (item: T) => boolean): Promise<T | null>;

  /**
   * Count total matching records
   */
  count(predicate?: (item: T) => boolean): Promise<number>;
}
