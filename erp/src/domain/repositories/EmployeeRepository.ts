import { query } from '../../config/database';
import { Employee, EmployeeSchema } from '../entities/Employee';
import { v4 as uuidv4 } from "uuid";

export class EmployeeRepository {
  public async findAll(companyId: string, options?: { departmentId?: string; employmentStatus?: string }): Promise<Employee[]> {
    let sql = `SELECT e.*, d.department_name 
               FROM employees e 
               LEFT JOIN departments d ON e.department_id = d.department_id 
               WHERE e.company_id = $1 AND e.deleted_at IS NULL`;
    const params: unknown[] = [companyId];
    let paramIndex = 2;

    if (options?.departmentId) {
      sql += ` AND e.department_id = $${paramIndex++}`;
      params.push(options.departmentId);
    }
    if (options?.employmentStatus) {
      sql += ` AND e.employment_status = $${paramIndex++}`;
      params.push(options.employmentStatus);
    }

    sql += " ORDER BY e.first_name ASC, e.last_name ASC";
    const result = await query(sql, params);
    return result.rows.map((row) => new Employee(this.mapRowToEmployee(row)));
  }

  public async findById(employeeId: string): Promise<Employee | null> {
    const result = await query(
      `SELECT e.*, d.department_name 
       FROM employees e 
       LEFT JOIN departments d ON e.department_id = d.department_id 
       WHERE e.employee_id = $1 AND e.deleted_at IS NULL`,
      [employeeId]
    );
    if (result.rows.length === 0) return null;
    return new Employee(this.mapRowToEmployee(result.rows[0]));
  }

  public async findByEmail(email: string, companyId: string): Promise<Employee | null> {
    const result = await query(
      `SELECT e.*, d.department_name 
       FROM employees e 
       LEFT JOIN departments d ON e.department_id = d.department_id 
       WHERE e.email = $1 AND e.company_id = $2 AND e.deleted_at IS NULL`,
      [email, companyId]
    );
    if (result.rows.length === 0) return null;
    return new Employee(this.mapRowToEmployee(result.rows[0]));
  }

  public async findByCode(employeeCode: string, companyId: string): Promise<Employee | null> {
    const result = await query(
      `SELECT e.*, d.department_name 
       FROM employees e 
       LEFT JOIN departments d ON e.department_id = d.department_id 
       WHERE e.employee_code = $1 AND e.company_id = $2 AND e.deleted_at IS NULL`,
      [employeeCode, companyId]
    );
    if (result.rows.length === 0) return null;
    return new Employee(this.mapRowToEmployee(result.rows[0]));
  }

  public async create(employeeData: Omit<Employee, 'toJSON'>): Promise<Employee> {
    const employeeId = uuidv4();
    const now = new Date().toISOString();

    const result = await query(
      `INSERT INTO employees (employee_id, company_id, department_id, employee_code, first_name, last_name, email, phone,
        date_of_birth, gender, marital_status, nationality, address_line1, address_line2, city, state, postal_code, country,
        hire_date, termination_date, employment_status, employment_type, job_title, report_to_employee_id,
        bank_account_number, bank_name, tax_identification_number, social_security_number,
        emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, profile_image_url, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35)
       RETURNING *`,
      [
        employeeId,
        employeeData.companyId,
        employeeData.departmentId,
        employeeData.employeeCode,
        employeeData.firstName,
        employeeData.lastName,
        employeeData.email,
        employeeData.phone,
        employeeData.dateOfBirth,
        employeeData.gender,
        employeeData.maritalStatus,
        employeeData.nationality,
        employeeData.addressLine1,
        employeeData.addressLine2,
        employeeData.city,
        employeeData.state,
        employeeData.postalCode,
        employeeData.country,
        employeeData.hireDate,
        employeeData.terminationDate,
        employeeData.employmentStatus,
        employeeData.employmentType,
        employeeData.jobTitle,
        employeeData.reportToEmployeeId,
        employeeData.bankAccountNumber,
        employeeData.bankName,
        employeeData.taxIdentificationNumber,
        employeeData.socialSecurityNumber,
        employeeData.emergencyContactName,
        employeeData.emergencyContactPhone,
        employeeData.emergencyContactRelationship,
        employeeData.profileImageUrl,
        employeeData.status,
        now,
        now,
      ]
    );

    return new Employee(this.mapRowToEmployee(result.rows[0]));
  }

  public async update(employeeId: string, employeeData: Partial<Employee>): Promise<Employee | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    const fieldMappings: Record<string, string> = {
      departmentId: "department_id",
      employeeCode: "employee_code",
      firstName: "first_name",
      lastName: "last_name",
      email: "email",
      phone: "phone",
      dateOfBirth: "date_of_birth",
      gender: "gender",
      maritalStatus: "marital_status",
      nationality: "nationality",
      addressLine1: "address_line1",
      addressLine2: "address_line2",
      city: "city",
      state: "state",
      postalCode: "postal_code",
      country: "country",
      hireDate: "hire_date",
      terminationDate: "termination_date",
      employmentStatus: "employment_status",
      employmentType: "employment_type",
      jobTitle: "job_title",
      reportToEmployeeId: "report_to_employee_id",
      bankAccountNumber: "bank_account_number",
      bankName: "bank_name",
      taxIdentificationNumber: "tax_identification_number",
      socialSecurityNumber: "social_security_number",
      emergencyContactName: "emergency_contact_name",
      emergencyContactPhone: "emergency_contact_phone",
      emergencyContactRelationship: "emergency_contact_relationship",
      profileImageUrl: "profile_image_url",
      status: "status",
    };

    for (const [key, dbField] of Object.entries(fieldMappings)) {
      if ((employeeData as Record<string, unknown>)[key] !== undefined) {
        fields.push(`${dbField} = $${paramIndex++}`);
        values.push((employeeData as Record<string, unknown>)[key]);
      }
    }

    if (fields.length === 0) return this.findById(employeeId);

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date().toISOString());
    values.push(employeeId);

    const result = await query(
      `UPDATE employees SET ${fields.join(", ")} WHERE employee_id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      values
    );

    if (result.rows.length === 0) return null;
    return new Employee(this.mapRowToEmployee(result.rows[0]));
  }

  public async softDelete(employeeId: string): Promise<boolean> {
    const result = await query(
      `UPDATE employees SET deleted_at = $1, updated_at = $1 WHERE employee_id = $2 AND deleted_at IS NULL`,
      [new Date().toISOString(), employeeId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  private mapRowToEmployee(row: Record<string, unknown>): Employee {
    return EmployeeSchema.parse({
      employeeId: row.employee_id,
      companyId: row.company_id,
      departmentId: row.department_id,
      employeeCode: row.employee_code,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      phone: row.phone,
      dateOfBirth: row.date_of_birth,
      gender: row.gender,
      maritalStatus: row.marital_status,
      nationality: row.nationality,
      addressLine1: row.address_line1,
      addressLine2: row.address_line2,
      city: row.city,
      state: row.state,
      postalCode: row.postal_code,
      country: row.country,
      hireDate: row.hire_date,
      terminationDate: row.termination_date,
      employmentStatus: row.employment_status,
      employmentType: row.employment_type,
      jobTitle: row.job_title,
      reportToEmployeeId: row.report_to_employee_id,
      bankAccountNumber: row.bank_account_number,
      bankName: row.bank_name,
      taxIdentificationNumber: row.tax_identification_number,
      socialSecurityNumber: row.social_security_number,
      emergencyContactName: row.emergency_contact_name,
      emergencyContactPhone: row.emergency_contact_phone,
      emergencyContactRelationship: row.emergency_contact_relationship,
      profileImageUrl: row.profile_image_url,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    });
  }
}

export const employeeRepository = new EmployeeRepository();