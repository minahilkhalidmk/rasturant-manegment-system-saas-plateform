/**
 * Payment Zod Validation Schemas
 * Top Wok Online Ordering System
 */

import { z } from 'zod';

export const revolutCheckoutSchema = z.object({
  body: z
    .object({
      customerId: z.string().optional(),
      customer: z
        .object({
          name: z.string().optional(),
          fullName: z.string().optional(),
          email: z.string().email('Valid email address is required'),
          phone: z.string().min(7, 'Valid phone number is required'),
          deliveryAddress: z.string().optional(),
          address: z.string().optional(),
          apartment: z.string().optional(),
          area: z.string().optional(),
          city: z.string().optional(),
          postalCode: z.string().optional(),
          notes: z.string().optional(),
          instructions: z.string().optional(),
        })
        .transform((c) => {
          const name = (c.name || c.fullName || '').trim();
          const addressParts = [
            c.deliveryAddress || c.address,
            c.apartment,
            c.area,
            c.city,
            c.postalCode,
          ].filter(Boolean);
          const deliveryAddress = addressParts.join(', ').trim();
          const notes = (c.notes || c.instructions || '').trim();
          return {
            name: name || 'Valued Customer',
            email: c.email.trim(),
            phone: c.phone.trim(),
            deliveryAddress: deliveryAddress || undefined,
            notes: notes || undefined,
          };
        })
        .refine((c) => c.name.length >= 2, {
          message: 'Customer name is required (at least 2 characters)',
          path: ['name'],
        }),
      items: z
        .array(
          z.object({
            productId: z.string().min(1, 'Product ID is required'),
            quantity: z.number().int().positive('Item quantity must be a positive integer'),
            notes: z.string().optional(),
            selectedOptions: z
              .array(
                z.object({
                  groupTitle: z.string(),
                  optionName: z.string(),
                  priceDelta: z.number(),
                })
              )
              .optional(),
          })
        )
        .min(1, 'Order cart must contain at least one item'),
      orderType: z.enum(['DELIVERY', 'PICKUP', 'DINE_IN']),
      deliverySpeed: z.enum(['standard', 'express']).optional(),
      couponCode: z.string().optional(),
      branchId: z.string().optional(),
    })
    .refine(
      (data) => {
        if (data.orderType === 'DELIVERY') {
          return Boolean(data.customer.deliveryAddress && data.customer.deliveryAddress.trim().length > 0);
        }
        return true;
      },
      {
        message: "Delivery address is required when orderType is 'DELIVERY'",
        path: ['customer', 'deliveryAddress'],
      }
    ),
});

export const revolutVerifySchema = z.object({
  body: z.object({
    orderNumber: z.string().min(3, 'Valid orderNumber is required'),
    verificationToken: z.string().optional(),
    providerOrderId: z.string().optional(),
  }),
});
