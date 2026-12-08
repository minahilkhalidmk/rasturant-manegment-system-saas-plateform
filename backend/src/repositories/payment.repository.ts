/**
 * Payment Attempts Repository
 * Top Wok Online Ordering System
 * Supports MySQL via Prisma with in-memory fallback
 */

import { v4 as uuidv4 } from 'uuid';
import { getPrismaClient } from '../config/database.js';
import { logger } from '../utils/logger.js';
import { PaymentAttempt, RevolutPaymentStatus } from '../types/payment.types.js';

export class PaymentRepository {
  private inMemoryAttempts: Map<string, PaymentAttempt> = new Map();
  private static tableInitialized = false;

  private get prisma(): any {
    return getPrismaClient();
  }

  /**
   * Automatically ensure payment_attempts table exists in MySQL without requiring manual phpMyAdmin queries
   */
  public async initTable(): Promise<void> {
    if (PaymentRepository.tableInitialized) return;
    const client = this.prisma;
    if (!client) {
      logger.info('💳 PaymentRepository: Running in [IN-MEMORY] mode');
      PaymentRepository.tableInitialized = true;
      return;
    }

    try {
      const ddl = `
        CREATE TABLE IF NOT EXISTS \`payment_attempts\` (
          \`id\` VARCHAR(36) NOT NULL PRIMARY KEY,
          \`order_id\` VARCHAR(36) NOT NULL,
          \`order_number\` VARCHAR(50) NOT NULL,
          \`provider\` VARCHAR(30) NOT NULL DEFAULT 'REVOLUT',
          \`provider_order_id\` VARCHAR(100) NULL,
          \`amount_minor\` INT NOT NULL,
          \`currency\` VARCHAR(3) NOT NULL DEFAULT 'GBP',
          \`status\` ENUM('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
          \`idempotency_key\` VARCHAR(100) NOT NULL,
          \`verification_token\` VARCHAR(64) NOT NULL,
          \`checkout_url\` TEXT NULL,
          \`failure_reason\` TEXT NULL,
          \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          \`last_verified_at\` DATETIME(3) NULL,
          INDEX \`idx_payment_order_id\` (\`order_id\`),
          INDEX \`idx_payment_order_number\` (\`order_number\`),
          INDEX \`idx_payment_provider_order_id\` (\`provider_order_id\`),
          INDEX \`idx_payment_status\` (\`status\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `;
      await client.$executeRawUnsafe(ddl);
      PaymentRepository.tableInitialized = true;
      logger.info('💳 PaymentRepository: MySQL `payment_attempts` table verified & ready');

      // Safely ensure MySQL Order table paymentMethod column includes REVOLUT with zero downtime
      try {
        await client.$executeRawUnsafe(`
          ALTER TABLE \`Order\` 
          MODIFY COLUMN \`paymentMethod\` ENUM('STRIPE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'REVOLUT') 
          NOT NULL DEFAULT 'CASH_ON_DELIVERY';
        `);
        logger.info('💳 PaymentRepository: MySQL `Order.paymentMethod` enum updated to include REVOLUT');
      } catch (alterErr: any) {
        try {
          await client.$executeRawUnsafe(`
            ALTER TABLE \`order\` 
            MODIFY COLUMN \`paymentMethod\` ENUM('STRIPE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'REVOLUT') 
            NOT NULL DEFAULT 'CASH_ON_DELIVERY';
          `);
          logger.info('💳 PaymentRepository: MySQL `order.paymentMethod` enum updated to include REVOLUT');
        } catch (alterErr2: any) {
          logger.info(`ℹ️ PaymentRepository: Order.paymentMethod enum verification: ${alterErr2?.message || alterErr2}`);
        }
      }

      try {
        await client.$executeRawUnsafe(`ALTER TABLE \`Order\` ADD COLUMN \`revolutOrderId\` VARCHAR(100) NULL`);
      } catch {
        try {
          await client.$executeRawUnsafe(`ALTER TABLE \`order\` ADD COLUMN \`revolutOrderId\` VARCHAR(100) NULL`);
        } catch {
          // Column already exists or DDL is not permitted
        }
      }
    } catch (err: any) {
      logger.warn(`⚠️ PaymentRepository: Could not initialize payment_attempts table: ${err?.message || err}. Falling back to resilient mode.`);
    }
  }

  /**
   * Create a new payment attempt
   */
  public async createAttempt(
    data: Omit<PaymentAttempt, 'id' | 'createdAt' | 'updatedAt' | 'lastVerifiedAt'>
  ): Promise<PaymentAttempt> {
    const id = uuidv4();
    const now = new Date();

    const record: PaymentAttempt = {
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
      lastVerifiedAt: null,
    };

    // Always store in memory cache for immediate access
    this.inMemoryAttempts.set(id, { ...record });

    const client = this.prisma;
    if (client) {
      try {
        await client.$executeRawUnsafe(
          `INSERT INTO \`payment_attempts\`
            (\`id\`, \`order_id\`, \`order_number\`, \`provider\`, \`provider_order_id\`, \`amount_minor\`, \`currency\`, \`status\`, \`idempotency_key\`, \`verification_token\`, \`checkout_url\`, \`failure_reason\`, \`created_at\`, \`updated_at\`)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          record.id,
          record.orderId,
          record.orderNumber,
          record.provider,
          record.providerOrderId,
          record.amountMinor,
          record.currency,
          record.status,
          record.idempotencyKey,
          record.verificationToken,
          record.checkoutUrl,
          record.failureReason,
          record.createdAt,
          record.updatedAt
        );
      } catch (err: any) {
        logger.error(`❌ PaymentRepository.createAttempt MySQL insert failed: ${err?.message || err}`);
      }
    }

    return record;
  }

  /**
   * Find attempt by internal ID
   */
  public async findById(id: string): Promise<PaymentAttempt | null> {
    const client = this.prisma;
    if (client) {
      try {
        const rows: any[] = await client.$queryRawUnsafe(
          `SELECT * FROM \`payment_attempts\` WHERE \`id\` = ? LIMIT 1`,
          id
        );
        if (rows && rows.length > 0) {
          return this.mapRow(rows[0]);
        }
      } catch (err) {
        // Fall back to memory
      }
    }
    return this.inMemoryAttempts.get(id) || null;
  }

  /**
   * Find latest attempt for an order number
   */
  public async findLatestByOrderNumber(orderNumber: string): Promise<PaymentAttempt | null> {
    const client = this.prisma;
    if (client) {
      try {
        const rows: any[] = await client.$queryRawUnsafe(
          `SELECT * FROM \`payment_attempts\` WHERE \`order_number\` = ? ORDER BY \`created_at\` DESC LIMIT 1`,
          orderNumber
        );
        if (rows && rows.length > 0) {
          return this.mapRow(rows[0]);
        }
      } catch (err) {
        // Fall back to memory
      }
    }

    const matched = Array.from(this.inMemoryAttempts.values())
      .filter((a) => a.orderNumber === orderNumber)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return matched[0] || null;
  }

  /**
   * Find attempt by order number and verification token (Prevents IDOR)
   */
  public async findByOrderNumberAndToken(
    orderNumber: string,
    verificationToken: string
  ): Promise<PaymentAttempt | null> {
    const client = this.prisma;
    if (client) {
      try {
        const rows: any[] = await client.$queryRawUnsafe(
          `SELECT * FROM \`payment_attempts\` 
           WHERE \`order_number\` = ? AND \`verification_token\` = ? 
           ORDER BY \`created_at\` DESC LIMIT 1`,
          orderNumber,
          verificationToken
        );
        if (rows && rows.length > 0) {
          return this.mapRow(rows[0]);
        }
      } catch (err) {
        // Fall back to memory
      }
    }

    const matched = Array.from(this.inMemoryAttempts.values())
      .filter((a) => a.orderNumber === orderNumber && a.verificationToken === verificationToken)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return matched[0] || null;
  }

  /**
   * Find attempt by Revolut provider order ID
   */
  public async findByProviderOrderId(providerOrderId: string): Promise<PaymentAttempt | null> {
    const client = this.prisma;
    if (client) {
      try {
        const rows: any[] = await client.$queryRawUnsafe(
          `SELECT * FROM \`payment_attempts\` WHERE \`provider_order_id\` = ? LIMIT 1`,
          providerOrderId
        );
        if (rows && rows.length > 0) {
          return this.mapRow(rows[0]);
        }
      } catch (err) {
        // Fall back to memory
      }
    }

    for (const attempt of this.inMemoryAttempts.values()) {
      if (attempt.providerOrderId === providerOrderId) return attempt;
    }
    return null;
  }

  /**
   * Update payment status and failure reason
   */
  public async updateStatus(
    id: string,
    status: RevolutPaymentStatus,
    failureReason: string | null = null
  ): Promise<PaymentAttempt | null> {
    const now = new Date();
    const existing = await this.findById(id);
    if (!existing) return null;

    existing.status = status;
    existing.failureReason = failureReason;
    existing.updatedAt = now;
    existing.lastVerifiedAt = now;

    this.inMemoryAttempts.set(id, { ...existing });

    const client = this.prisma;
    if (client) {
      try {
        await client.$executeRawUnsafe(
          `UPDATE \`payment_attempts\`
           SET \`status\` = ?, \`failure_reason\` = ?, \`updated_at\` = ?, \`last_verified_at\` = ?
           WHERE \`id\` = ?`,
          status,
          failureReason,
          now,
          now,
          id
        );
      } catch (err: any) {
        logger.error(`❌ PaymentRepository.updateStatus MySQL update failed: ${err?.message || err}`);
      }
    }

    return existing;
  }

  /**
   * Find pending attempts for background reconciliation
   */
  public async findPendingAttemptsForReconciliation(
    olderThanMinutes: number = 2,
    limit: number = 20
  ): Promise<PaymentAttempt[]> {
    const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000);
    const maxAge = new Date(Date.now() - 24 * 60 * 60 * 1000); // Recover same-day captured payments marked failed by a stale verify path

    const client = this.prisma;
    if (client) {
      try {
        const rows: any[] = await client.$queryRawUnsafe(
          `SELECT * FROM \`payment_attempts\` 
           WHERE \`status\` IN ('PENDING', 'PROCESSING', 'FAILED') AND \`provider_order_id\` IS NOT NULL
             AND \`created_at\` <= ? AND \`created_at\` >= ?
           ORDER BY \`created_at\` ASC LIMIT ?`,
          cutoff,
          maxAge,
          limit
        );
        if (rows && rows.length > 0) {
          return rows.map((r) => this.mapRow(r));
        }
      } catch (err) {
        // Fall back to memory
      }
    }

    return Array.from(this.inMemoryAttempts.values())
      .filter(
        (a) =>
          ['PENDING', 'PROCESSING', 'FAILED'].includes(a.status) &&
          Boolean(a.providerOrderId) &&
          a.createdAt <= cutoff &&
          a.createdAt >= maxAge
      )
      .slice(0, limit);
  }

  private mapRow(row: any): PaymentAttempt {
    return {
      id: row.id,
      orderId: row.order_id,
      orderNumber: row.order_number,
      provider: row.provider,
      providerOrderId: row.provider_order_id,
      amountMinor: Number(row.amount_minor),
      currency: row.currency,
      status: row.status,
      idempotencyKey: row.idempotency_key,
      verificationToken: row.verification_token,
      checkoutUrl: row.checkout_url,
      failureReason: row.failure_reason,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      lastVerifiedAt: row.last_verified_at ? new Date(row.last_verified_at) : null,
    };
  }
}

export const paymentRepository = new PaymentRepository();
