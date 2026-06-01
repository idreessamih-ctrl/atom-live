import { BaseEntity } from '../../../core/entities/BaseEntity';
import { z } from 'zod';

export interface ICompanySettings {
  fiscalYearStart: string; // MM-DD format
  currency: string;
  timezone: string;
  dateFormat: string;
  decimalPlaces: number;
  autoApproveLeave: boolean;
  overtimeMultiplier: number;
  taxCalculationMethod: 'exclusive' | 'inclusive';
  inventoryValuationMethod: 'fifo' | 'lifo' | 'average';
}

export const CompanySchema = z.object({
  name: z.string().min(2).max(200),
  legalName: z.string().min(2).max(200),
  taxId: z.string().min(5).max(50),
  email: z.string().email(),
  phone: z.string().min(7).max(20),
  address: z.string().min(5).max(500),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(100),
  country: z.string().min(2).max(100),
  postalCode: z.string().min(3).max(20),
  settings: z.object({
    fiscalYearStart: z.string().regex(/^\d{2}-\d{2}$/),
    currency: z.string().length(3),
    timezone: z.string(),
    dateFormat: z.string(),
    decimalPlaces: z.number().int().min(0).max(6),
    autoApproveLeave: z.boolean(),
    overtimeMultiplier: z.number().min(1).max(3),
    taxCalculationMethod: z.enum(['exclusive', 'inclusive']),
    inventoryValuationMethod: z.enum(['fifo', 'lifo', 'average'])
  })
});

export type CompanyCreateInput = z.infer<typeof CompanySchema>;

export class Company extends BaseEntity {
  public name: string;
  public legalName: string;
  public taxId: string;
  public email: string;
  public phone: string;
  public address: string;
  public city: string;
  public state: string;
  public country: string;
  public postalCode: string;
  public isActive: boolean;
  public settings: ICompanySettings;

  constructor(createdBy: string, data: CompanyCreateInput, id?: string) {
    super(createdBy, id);
    this.name = data.name;
    this.legalName = data.legalName;
    this.taxId = data.taxId;
    this.email = data.email;
    this.phone = data.phone;
    this.address = data.address;
    this.city = data.city;
    this.state = data.state;
    this.country = data.country;
    this.postalCode = data.postalCode;
    this.isActive = true;
    this.settings = {
      fiscalYearStart: data.settings.fiscalYearStart,
      currency: data.settings.currency,
      timezone: data.settings.timezone,
      dateFormat: data.settings.dateFormat,
      decimalPlaces: data.settings.decimalPlaces,
      autoApproveLeave: data.settings.autoApproveLeave,
      overtimeMultiplier: data.settings.overtimeMultiplier,
      taxCalculationMethod: data.settings.taxCalculationMethod,
      inventoryValuationMethod: data.settings.inventoryValuationMethod
    };
  }

  public deactivate(userId: string): void {
    this.isActive = false;
    this.markAsUpdated(userId);
  }

  public activate(userId: string): void {
    this.isActive = true;
    this.markAsUpdated(userId);
  }

  public updateSettings(userId: string, settings: Partial<ICompanySettings>): void {
    this.settings = { ...this.settings, ...settings };
    this.markAsUpdated(userId);
  }

  public toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      name: this.name,
      legalName: this.legalName,
      taxId: this.taxId,
      email: this.email,
      phone: this.phone,
      address: this.address,
      city: this.city,
      state: this.state,
      country: this.country,
      postalCode: this.postalCode,
      isActive: this.isActive,
      settings: this.settings
    };
  }
}