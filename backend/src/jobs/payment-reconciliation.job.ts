/**
 * Payment Background Reconciliation Job
 * Top Wok Online Ordering System
 * Periodically verifies pending Revolut payments (Zero Webhook safety net)
 */

import { paymentRepository } from '../repositories/payment.repository.js';
import { paymentVerificationService } from '../services/payment-verification.service.js';
import { RevolutConfig } from '../config/revolut.config.js';
import { logger } from '../utils/logger.js';

export class PaymentReconciliationJob {
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;
  private intervalMs = 3 * 60 * 1000; // Run every 3 minutes

  /**
   * Start the background reconciliation runner
   */
  public start(): void {
    if (this.timer) return;
    if (!RevolutConfig.isConfigured()) {
      logger.info('ℹ️ PaymentReconciliationJob: Revolut key not configured, job idle.');
      return;
    }

    logger.info('🔄 PaymentReconciliationJob: Started background reconciliation runner (every 3 mins)');
    this.timer = setInterval(() => {
      void this.runReconciliationCycle();
    }, this.intervalMs);
  }

  /**
   * Stop the runner gracefully
   */
  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      logger.info('🛑 PaymentReconciliationJob: Stopped.');
    }
  }

  /**
   * Run a single reconciliation cycle
   */
  public async runReconciliationCycle(): Promise<number> {
    if (this.isRunning) return 0;
    this.isRunning = true;

    try {
      const pendingAttempts = await paymentRepository.findPendingAttemptsForReconciliation(0, 25);
      if (!pendingAttempts.length) {
        return 0;
      }

      logger.info(`🔄 [RECONCILIATION] Checking ${pendingAttempts.length} pending Revolut payment attempts...`);
      let reconciledCount = 0;

      for (const attempt of pendingAttempts) {
        try {
          const result = await paymentVerificationService.verifyAdminManual(attempt.orderNumber);
          if (result.paymentStatus === 'PAID') {
            reconciledCount++;
            logger.info(`✅ [RECONCILIATION] Reconciled Order ${attempt.orderNumber} to PAID`);
          } else if (result.paymentStatus === 'FAILED') {
            logger.info(`❌ [RECONCILIATION] Order ${attempt.orderNumber} payment marked as FAILED`);
          }
        } catch (err: any) {
          logger.warn(`⚠️ [RECONCILIATION] Could not verify attempt ${attempt.id}: ${err?.message || err}`);
        }
      }

      return reconciledCount;
    } catch (err: any) {
      logger.error(`❌ [RECONCILIATION_ERROR] Cycle error: ${err?.message || err}`);
      return 0;
    } finally {
      this.isRunning = false;
    }
  }
}

export const paymentReconciliationJob = new PaymentReconciliationJob();
