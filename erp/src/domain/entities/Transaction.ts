import { z } from "zod";

export const TransactionSchema = z.object({
  journalEntryId: z.string().uuid().optional(),
  companyId: z.string().uuid(),
  entryNumber: z.string().min(1).max(50),
  entryDate: z.string(),
  reference: z.string().nullable().optional(),
  description: z.string().min(1),
  status: z.enum(["draft", "posted", "cancelled"]).default("draft"),
  createdBy: z.string().uuid().nullable().optional(),
  postedBy: z.string().uuid().nullable().optional(),
  postedAt: z.string().datetime().nullable().optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
  lines: z.array(z.object({
    accountId: z.string().uuid(),
    debitAmount: z.number().min(0).default(0),
    creditAmount: z.number().min(0).default(0),
    description: z.string().nullable().optional(),
  })).min(2),
});

export type TransactionType = z.infer<typeof TransactionSchema>;

export class Transaction {
  public readonly journalEntryId?: string;
  public readonly companyId: string;
  public readonly entryNumber: string;
  public readonly entryDate: string;
  public readonly reference: string | null;
  public readonly description: string;
  public readonly status: string;
  public readonly createdBy: string | null;
  public readonly postedBy: string | null;
  public readonly postedAt: string | null;
  public readonly createdAt: string;
  public readonly updatedAt: string;
  public readonly deletedAt: string | null;
  public readonly lines: Array<{
    accountId: string;
    debitAmount: number;
    creditAmount: number;
    description: string | null;
  }>;

  constructor(data: TransactionType) {
    const validated = TransactionSchema.parse(data);
    this.journalEntryId = validated.journalEntryId;
    this.companyId = validated.companyId;
    this.entryNumber = validated.entryNumber;
    this.entryDate = validated.entryDate;
    this.reference = validated.reference ?? null;
    this.description = validated.description;
    this.status = validated.status;
    this.createdBy = validated.createdBy ?? null;
    this.postedBy = validated.postedBy ?? null;
    this.postedAt = validated.postedAt ?? null;
    this.createdAt = validated.createdAt ?? new Date().toISOString();
    this.updatedAt = validated.updatedAt ?? new Date().toISOString();
    this.deletedAt = validated.deletedAt ?? null;
    this.lines = validated.lines;
  }

  public validateDoubleEntry(): boolean {
    const totalDebits = this.lines.reduce((sum, line) => sum + line.debitAmount, 0);
    const totalCredits = this.lines.reduce((sum, line) => sum + line.creditAmount, 0);
    return Math.abs(totalDebits - totalCredits) < 0.01;
  }

  public toJSON(): Record<string, unknown> {
    return {
      journalEntryId: this.journalEntryId,
      companyId: this.companyId,
      entryNumber: this.entryNumber,
      entryDate: this.entryDate,
      reference: this.reference,
      description: this.description,
      status: this.status,
      createdBy: this.createdBy,
      postedBy: this.postedBy,
      postedAt: this.postedAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      lines: this.lines,
      isBalanced: this.validateDoubleEntry(),
    };
  }
}