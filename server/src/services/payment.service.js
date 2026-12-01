import { HttpError } from '../middleware/errorHandler.js';

// Mock payment. To use a real gateway later (Stripe, Razorpay...),
// replace the body of this function and keep the same return value.
//
// Test cards: any 16 digits works, except numbers ending in 0000 which are declined.
export async function chargeCard({ cardNumber, amount }) {
  const digits = String(cardNumber || '').replace(/\s/g, '');

  if (!/^\d{16}$/.test(digits)) throw new HttpError(400, 'Card number must be 16 digits');
  if (digits.endsWith('0000')) throw new HttpError(402, 'Payment declined by the bank');

  return { last4: digits.slice(-4), amount };
}
