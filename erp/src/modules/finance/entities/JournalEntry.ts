import { BaseEntity } from '../../../core/entities/BaseEntity';
import { z } from 'zod';
import { Decimal } from 'decimal.js';

export interface IJournalLine {
  id: string;
  accountId: string;
  description: string;
  debitAmount: Decimal;
  creditAmount: Decimal;
  costCenterId: string | null;
  projectId: string | null;
}

export const JournalLineSchema = z.object({
  accountId: z.string().uuid(),
  description: z.string().min(1).max(500),
  debitAmount: z.number().min(0),
  creditAmount: z.number().min(0),
  costCenterId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional()
});

export const JournalEntrySchema = z.object({
  companyId: z.string().uuid(),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1).max(1000),
  lines: z.array(JournalLineSchema).min(2).max(1000)
}).refine(
  (data) => {
    const totalDebit = data.lines.reduce((sum, line) => sum + line.debitAmount, 0);
    const totalCredit = data.lines.reduce((sum, line) => sum + line.creditAmount, 0);
    return Math.abs(totalDebit - totalCredit) < 0.001;
  },
  { message: 'Total debits must equal total credits' }
).refine(
  (data) => {
    return data.lines.every(line => 
      (line.debitAmount > 0 && line.creditAmount === 0) ||
      (line.creditAmount > 0 && line.debitAmount === 0)
    );
  },
  { message: 'Each line must have either debit or credit, not both' }
);

export type JournalEntryCreateInput = z.infer<typeof JournalEntrySchema>;
export type JournalEntryStatus = 'draft' | 'posted' | 'reversed';

export class JournalEntry extends BaseEntity {
  public companyId: string;
  public journalNumber: string;
  public entryDate: Date;
  public description: string;
  public status: JournalEntryStatus;
  public lines: IJournalLine[];
  public totalDebit: Decimal;
  public totalCredit: Decimal;
  public postedAt: Date | null;
  public postedBy: string | null;
  public reversedAt: Date | null;
  public reversedBy: string | null;
  public reverseOfJournalEntryId: string | null;

  constructor(
    createdBy: string,
    data: JournalEntryCreateInput,
    journalNumber: string,
    id?: string
  ) {
    super(createdBy, id);
    this.companyId = data.companyId;
    this.journalNumber = journalNumber;
    this.entryDate = new Date(data.entryDate);
    this.description = data.description;
    this.status = 'draft';
    this.lines = data.lines.map((line, index) => ({
      id: `${this.id}-line-${index}`,
      accountId: line.accountId,
      description: line.description,
      debitAmount: new Decimal(line.debitAmount),
      creditAmount: new Decimal(line.creditAmount),
      costCenterId: line.costCenterId || null,
      projectId: line.projectId || null
    }));
    this.totalDebit = this.lines.reduce(
      (sum, line) => sum.plus(line.debitAmount), 
      new Decimal(0)
    );
    this.totalCredit = this.lines.reduce(
      (sum, line) => sum.plus(line.creditAmount), 
      new Decimal(0)
    );
    this.postedAt = null;
    this.postedBy = null;
    this.reversedAt = null;
    this.reversedBy = null;
    this.reverseOfJournalEntryId = null;
  }

  public validateDoubleEntry(): { isValid: boolean; difference: Decimal } {
    const difference = this.totalDebit.minus(this.totalCredit);
    return {
      isValid: difference.abs().lessThan(0.001),
      difference
    };
  }

  public post(userId: string): void {
    if (this.status !== 'draft') {
      throw new Error('Only draft journal entries can be posted');
    }
    
    const validation = this.validateDoubleEntry();
    if (!validation.isValid) {
      throw new Error(
        `Double-entry validation failed. Difference: ${validation.difference.toFixed(2)}`
      );
    }
    
    this.status = 'posted';
    this.postedAt = new Date();
    this.postedBy = userId;
    this.markAsUpdated(userId);
  }

  public reverse(userId: string, reason: string): JournalEntry {
    if (this.status !== 'posted') {
      throw new Error('Only posted journal entries can be reversed');
    }
    
    const reversalLines = this.lines.map(line => ({
      accountId: line.accountId,
      description: `Reversal: ${reason} - ${line.description}`,
      debitAmount: line.creditAmount.toNumber(),
      creditAmount: line.debitAmount.toNumber(),
      costCenterId: line.costCenterId,
      projectId: line.projectId
    }));
    
    const reversalEntry = new JournalEntry(
      userId,
      {
        companyId: this.companyId,
        entryDate: new Date().toISOString().split('T')[0],
        description: `Reversal of journal ${this.journalNumber}: ${reason}`,
        lines: reversalLines
      },
      `${this.journalNumber}-REV`,
      undefined
    );
    
    reversalEntry.reverseOfJournalEntryId = this.id;
    
    this.status = 'reversed';
    this.reversedAt = new Date();
    this.reversedBy = userId;
    this.markAsUpdated(userId);
    
    return reversalEntry;
  }

  public toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      companyId: this.companyId,
      journalNumber: this.journalNumber,
      entryDate: this.entryDate.toISOString().split('T')[0],
      description: this.description,
      status: this.status,
      lines: this.lines.map(line => ({
        ...line,
        debitAmount: line.debitAmount.toNumber(),
        creditAmount: line.creditAmount.toNumber()
      })),
      totalDebit: this.totalDebit.toNumber(),
      totalCredit: this.totalCredit.toNumber(),
      postedAt: this.postedAt?.toISOString() || null,
      postedBy: this.postedBy,
      reversedAt: this.reversedAt?.toISOString() || null,
      reversedBy: this.reversedBy,
      reverseOfJournalEntryId: this.reverseOfJournalEntryId
    };
  }
}