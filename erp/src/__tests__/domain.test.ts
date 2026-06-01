import { v4 as uuidv4 } from 'uuid';
import { describe, it, expect } from 'vitest';

// ============================================================
// UNIT TESTS: Domain Logic, Validators, Constructors
// ============================================================

// --- Mock Validators (simulating real domain logic) ---

function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function validatePassword(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (password.length < 8) errors.push('Password must be at least 8 characters');
  if (!/[A-Z]/.test(password)) errors.push('Password must contain an uppercase letter');
  if (!/[a-z]/.test(password)) errors.push('Password must contain a lowercase letter');
  if (!/[0-9]/.test(password)) errors.push('Password must contain a number');
  if (!/[!@#$%^&*]/.test(password)) errors.push('Password must contain a special character');
  return { valid: errors.length === 0, errors };
}

function validateDoubleEntry(debits: number[], credits: number[]): boolean {
  const totalDebit = debits.reduce((s, d) => s + d, 0);
  const totalCredit = credits.reduce((s, c) => s + c, 0);
  const epsilon = 0.001;
  return Math.abs(totalDebit - totalCredit) < epsilon;
}

function calculateOrderTotal(
  items: { quantity: number; unitPrice: number; discountPercent: number; taxRate: number }[]
): { subtotal: number; discountAmount: number; taxAmount: number; totalAmount: number } {
  let subtotal = 0;
  let discountAmount = 0;
  let taxAmount = 0;

  for (const item of items) {
    const lineTotal = item.quantity * item.unitPrice;
    const lineDiscount = lineTotal * (item.discountPercent / 100);
    const lineAfterDiscount = lineTotal - lineDiscount;
    const lineTax = lineAfterDiscount * (item.taxRate / 100);

    subtotal += lineTotal;
    discountAmount += lineDiscount;
    taxAmount += lineTax;
  }

  const totalAmount = subtotal - discountAmount + taxAmount;
  return { subtotal, discountAmount, taxAmount, totalAmount };
}

function calculateStockLevels(
  currentQuantity: number,
  reservedQuantity: number
): { availableQuantity: number; isLowStock: boolean } {
  const availableQuantity = currentQuantity - reservedQuantity;
  const isLowStock = availableQuantity < 10;
  return { availableQuantity, isLowStock };
}

function calculatePayrollNet(
  basicSalary: number,
  allowances: number,
  deductions: number,
  tax: number,
  bonus: number,
  overtimePay: number
): number {
  const gross = basicSalary + allowances + bonus + overtimePay;
  const net = gross - deductions - tax;
  return Math.max(0, net);
}

function validateWorkOrderStatusTransition(currentStatus: string, newStatus: string): boolean {
  const allowedTransitions: Record<string, string[]> = {
    planned: ['released', 'cancelled'],
    released: ['in_progress', 'cancelled'],
    in_progress: ['completed', 'on_hold'],
    on_hold: ['in_progress', 'cancelled'],
    completed: ['closed'],
    cancelled: [],
    closed: [],
  };

  const transitions = allowedTransitions[currentStatus];
  if (!transitions) return false;
  return transitions.includes(newStatus);
}

// ============================================================
// TESTS
// ============================================================

describe('Domain Validators', () => {
  describe('isValidUUID', () => {
    it('should return true for valid UUID v4', () => {
      expect(isValidUUID(uuidv4())).toBe(true);
    });

    it('should return false for invalid string', () => {
      expect(isValidUUID('not-a-uuid')).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isValidUUID('')).toBe(false);
    });
  });

  describe('validateEmail', () => {
    it('should return true for valid email', () => {
      expect(validateEmail('user@example.com')).toBe(true);
    });

    it('should return false for invalid email', () => {
      expect(validateEmail('invalid-email')).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(validateEmail('')).toBe(false);
    });
  });

  describe('validatePassword', () => {
    it('should return valid for strong password', () => {
      const result = validatePassword('StrongP@ss1');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should return errors for weak password', () => {
      const result = validatePassword('weak');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should detect missing uppercase', () => {
      const result = validatePassword('weakpass1@');
      expect(result.errors).toContain('Password must contain an uppercase letter');
    });
  });
});

describe('Finance Domain', () => {
  describe('validateDoubleEntry', () => {
    it('should return true when debits equal credits', () => {
      expect(validateDoubleEntry([100, 200], [150, 150])).toBe(true);
    });

    it('should return false when debits do not equal credits', () => {
      expect(validateDoubleEntry([100, 200], [100, 100])).toBe(false);
    });

    it('should return true for empty arrays', () => {
      expect(validateDoubleEntry([], [])).toBe(true);
    });

    it('should handle floating point precision', () => {
      expect(validateDoubleEntry([100.001], [100.001])).toBe(true);
    });
  });

  describe('calculateOrderTotal', () => {
    it('should calculate totals correctly with no discounts or tax', () => {
      const items = [{ quantity: 2, unitPrice: 50, discountPercent: 0, taxRate: 0 }];
      const result = calculateOrderTotal(items);
      expect(result.subtotal).toBe(100);
      expect(result.discountAmount).toBe(0);
      expect(result.taxAmount).toBe(0);
      expect(result.totalAmount).toBe(100);
    });

    it('should apply discounts correctly', () => {
      const items = [{ quantity: 2, unitPrice: 100, discountPercent: 10, taxRate: 0 }];
      const result = calculateOrderTotal(items);
      expect(result.subtotal).toBe(200);
      expect(result.discountAmount).toBe(20);
      expect(result.totalAmount).toBe(180);
    });

    it('should apply tax correctly', () => {
      const items = [{ quantity: 1, unitPrice: 100, discountPercent: 0, taxRate: 10 }];
      const result = calculateOrderTotal(items);
      expect(result.subtotal).toBe(100);
      expect(result.taxAmount).toBe(10);
      expect(result.totalAmount).toBe(110);
    });

    it('should handle multiple items', () => {
      const items = [
        { quantity: 2, unitPrice: 50, discountPercent: 0, taxRate: 0 },
        { quantity: 1, unitPrice: 100, discountPercent: 10, taxRate: 5 },
      ];
      const result = calculateOrderTotal(items);
      expect(result.subtotal).toBe(200);
      expect(result.discountAmount).toBe(10);
      expect(result.taxAmount).toBe(4.5);
      expect(result.totalAmount).toBe(194.5);
    });
  });
});

describe('Inventory Domain', () => {
  describe('calculateStockLevels', () => {
    it('should calculate available quantity correctly', () => {
      const result = calculateStockLevels(100, 20);
      expect(result.availableQuantity).toBe(80);
      expect(result.isLowStock).toBe(false);
    });

    it('should detect low stock', () => {
      const result = calculateStockLevels(15, 10);
      expect(result.availableQuantity).toBe(5);
      expect(result.isLowStock).toBe(true);
    });

    it('should handle zero stock', () => {
      const result = calculateStockLevels(0, 0);
      expect(result.availableQuantity).toBe(0);
      expect(result.isLowStock).toBe(true);
    });
  });
});

describe('HR Domain', () => {
  describe('calculatePayrollNet', () => {
    it('should calculate net pay correctly', () => {
      const net = calculatePayrollNet(5000, 500, 200, 800, 1000, 300);
      expect(net).toBe(5800);
    });

    it('should not return negative net pay', () => {
      const net = calculatePayrollNet(1000, 0, 2000, 500, 0, 0);
      expect(net).toBe(0);
    });

    it('should handle zero values', () => {
      const net = calculatePayrollNet(0, 0, 0, 0, 0, 0);
      expect(net).toBe(0);
    });
  });
});

describe('Manufacturing Domain', () => {
  describe('validateWorkOrderStatusTransition', () => {
    it('should allow planned -> released', () => {
      expect(validateWorkOrderStatusTransition('planned', 'released')).toBe(true);
    });

    it('should allow in_progress -> completed', () => {
      expect(validateWorkOrderStatusTransition('in_progress', 'completed')).toBe(true);
    });

    it('should deny planned -> completed', () => {
      expect(validateWorkOrderStatusTransition('planned', 'completed')).toBe(false);
    });

    it('should deny cancelled -> any', () => {
      expect(validateWorkOrderStatusTransition('cancelled', 'planned')).toBe(false);
    });

    it('should return false for invalid current status', () => {
      expect(validateWorkOrderStatusTransition('invalid', 'planned')).toBe(false);
    });
  });
});