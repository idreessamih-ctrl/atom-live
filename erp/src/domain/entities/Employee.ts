import { z } from "zod";

export const EmployeeSchema = z.object({
  employeeId: z.string().uuid().optional(),
  companyId: z.string().uuid(),
  departmentId: z.string().uuid().nullable().optional(),
  employeeCode: z.string().min(1).max(50),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email().max(255),
  phone: z.string().nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  maritalStatus: z.string().nullable().optional(),
  nationality: z.string().nullable().optional(),
  addressLine1: z.string().nullable().optional(),
  addressLine2: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  postalCode: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  hireDate: z.string(),
  terminationDate: z.string().nullable().optional(),
  employmentStatus: z.string().default("active"),
  employmentType: z.string().default("full_time"),
  jobTitle: z.string().nullable().optional(),
  reportToEmployeeId: z.string().uuid().nullable().optional(),
  bankAccountNumber: z.string().nullable().optional(),
  bankName: z.string().nullable().optional(),
  taxIdentificationNumber: z.string().nullable().optional(),
  socialSecurityNumber: z.string().nullable().optional(),
  emergencyContactName: z.string().nullable().optional(),
  emergencyContactPhone: z.string().nullable().optional(),
  emergencyContactRelationship: z.string().nullable().optional(),
  profileImageUrl: z.string().nullable().optional(),
  status: z.string().default("active"),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
});

export type EmployeeType = z.infer<typeof EmployeeSchema>;

export class Employee {
  public readonly employeeId?: string;
  public readonly companyId: string;
  public readonly departmentId: string | null;
  public readonly employeeCode: string;
  public readonly firstName: string;
  public readonly lastName: string;
  public readonly email: string;
  public readonly phone: string | null;
  public readonly dateOfBirth: string | null;
  public readonly gender: string | null;
  public readonly maritalStatus: string | null;
  public readonly nationality: string | null;
  public readonly addressLine1: string | null;
  public readonly addressLine2: string | null;
  public readonly city: string | null;
  public readonly state: string | null;
  public readonly postalCode: string | null;
  public readonly country: string | null;
  public readonly hireDate: string;
  public readonly terminationDate: string | null;
  public readonly employmentStatus: string;
  public readonly employmentType: string;
  public readonly jobTitle: string | null;
  public readonly reportToEmployeeId: string | null;
  public readonly bankAccountNumber: string | null;
  public readonly bankName: string | null;
  public readonly taxIdentificationNumber: string | null;
  public readonly socialSecurityNumber: string | null;
  public readonly emergencyContactName: string | null;
  public readonly emergencyContactPhone: string | null;
  public readonly emergencyContactRelationship: string | null;
  public readonly profileImageUrl: string | null;
  public readonly status: string;
  public readonly createdAt: string;
  public readonly updatedAt: string;
  public readonly deletedAt: string | null;

  constructor(data: EmployeeType) {
    const validated = EmployeeSchema.parse(data);
    this.employeeId = validated.employeeId;
    this.companyId = validated.companyId;
    this.departmentId = validated.departmentId ?? null;
    this.employeeCode = validated.employeeCode;
    this.firstName = validated.firstName;
    this.lastName = validated.lastName;
    this.email = validated.email;
    this.phone = validated.phone ?? null;
    this.dateOfBirth = validated.dateOfBirth ?? null;
    this.gender = validated.gender ?? null;
    this.maritalStatus = validated.maritalStatus ?? null;
    this.nationality = validated.nationality ?? null;
    this.addressLine1 = validated.addressLine1 ?? null;
    this.addressLine2 = validated.addressLine2 ?? null;
    this.city = validated.city ?? null;
    this.state = validated.state ?? null;
    this.postalCode = validated.postalCode ?? null;
    this.country = validated.country ?? null;
    this.hireDate = validated.hireDate;
    this.terminationDate = validated.terminationDate ?? null;
    this.employmentStatus = validated.employmentStatus;
    this.employmentType = validated.employmentType;
    this.jobTitle = validated.jobTitle ?? null;
    this.reportToEmployeeId = validated.reportToEmployeeId ?? null;
    this.bankAccountNumber = validated.bankAccountNumber ?? null;
    this.bankName = validated.bankName ?? null;
    this.taxIdentificationNumber = validated.taxIdentificationNumber ?? null;
    this.socialSecurityNumber = validated.socialSecurityNumber ?? null;
    this.emergencyContactName = validated.emergencyContactName ?? null;
    this.emergencyContactPhone = validated.emergencyContactPhone ?? null;
    this.emergencyContactRelationship = validated.emergencyContactRelationship ?? null;
    this.profileImageUrl = validated.profileImageUrl ?? null;
    this.status = validated.status;
    this.createdAt = validated.createdAt ?? new Date().toISOString();
    this.updatedAt = validated.updatedAt ?? new Date().toISOString();
    this.deletedAt = validated.deletedAt ?? null;
  }

  public toJSON(): Record<string, unknown> {
    return {
      employeeId: this.employeeId,
      companyId: this.companyId,
      departmentId: this.departmentId,
      employeeCode: this.employeeCode,
      firstName: this.firstName,
      lastName: this.lastName,
      email: this.email,
      phone: this.phone,
      dateOfBirth: this.dateOfBirth,
      gender: this.gender,
      maritalStatus: this.maritalStatus,
      nationality: this.nationality,
      addressLine1: this.addressLine1,
      addressLine2: this.addressLine2,
      city: this.city,
      state: this.state,
      postalCode: this.postalCode,
      country: this.country,
      hireDate: this.hireDate,
      terminationDate: this.terminationDate,
      employmentStatus: this.employmentStatus,
      employmentType: this.employmentType,
      jobTitle: this.jobTitle,
      reportToEmployeeId: this.reportToEmployeeId,
      bankAccountNumber: this.bankAccountNumber,
      bankName: this.bankName,
      taxIdentificationNumber: this.taxIdentificationNumber,
      socialSecurityNumber: this.socialSecurityNumber,
      emergencyContactName: this.emergencyContactName,
      emergencyContactPhone: this.emergencyContactPhone,
      emergencyContactRelationship: this.emergencyContactRelationship,
      profileImageUrl: this.profileImageUrl,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}