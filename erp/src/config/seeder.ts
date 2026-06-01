import pool from './database';
import bcryptjs from "bcryptjs";
import { v4 as uuidv4 } from "uuid";

async function seed(): Promise<void> {
  const client = await pool.connect();
  try {
    console.log("Starting database seeding...");
    
    const companyId = uuidv4();
    await client.query(
      `INSERT INTO companies (company_id, company_name, legal_name, tax_id, registration_number, email, status)
       VALUES ($1, 'Nexus Corp', 'Nexus Corporation', 'TAX-001', 'REG-001', 'info@nexuscorp.com', 'active')`,
      [companyId]
    );
    
    const adminRoleId = uuidv4();
    await client.query(
      `INSERT INTO roles (role_id, company_id, role_name, role_description, is_system_role)
       VALUES ($1, $2, 'System Administrator', 'Full system access', TRUE)`,
      [adminRoleId, companyId]
    );
    
    const permissions = [
      { code: 'users.create', name: 'Create Users', module: 'core' },
      { code: 'users.read', name: 'Read Users', module: 'core' },
      { code: 'users.update', name: 'Update Users', module: 'core' },
      { code: 'users.delete', name: 'Delete Users', module: 'core' },
      { code: 'roles.manage', name: 'Manage Roles', module: 'core' },
      { code: 'employees.create', name: 'Create Employees', module: 'hr' },
      { code: 'employees.read', name: 'Read Employees', module: 'hr' },
      { code: 'employees.update', name: 'Update Employees', module: 'hr' },
      { code: 'payroll.process', name: 'Process Payroll', module: 'hr' },
      { code: 'leave.approve', name: 'Approve Leave', module: 'hr' },
      { code: 'products.create', name: 'Create Products', module: 'inventory' },
      { code: 'products.read', name: 'Read Products', module: 'inventory' },
      { code: 'products.update', name: 'Update Products', module: 'inventory' },
      { code: 'stock.adjust', name: 'Adjust Stock', module: 'inventory' },
      { code: 'sales.create', name: 'Create Sales', module: 'sales' },
      { code: 'sales.read', name: 'Read Sales', module: 'sales' },
      { code: 'sales.update', name: 'Update Sales', module: 'sales' },
      { code: 'invoices.create', name: 'Create Invoices', module: 'sales' },
      { code: 'purchases.create', name: 'Create Purchases', module: 'procurement' },
      { code: 'purchases.approve', name: 'Approve Purchases', module: 'procurement' },
      { code: 'accounting.journal', name: 'Manage Journal Entries', module: 'accounting' },
      { code: 'accounting.reports', name: 'View Accounting Reports', module: 'accounting' },
      { code: 'projects.create', name: 'Create Projects', module: 'projects' },
      { code: 'projects.manage', name: 'Manage Projects', module: 'projects' },
      { code: 'manufacturing.manage', name: 'Manage Manufacturing', module: 'manufacturing' },
    ];
    
    for (const perm of permissions) {
      const permId = uuidv4();
      await client.query(
        `INSERT INTO permissions (permission_id, permission_code, permission_name, module)
         VALUES ($1, $2, $3, $4)`,
        [permId, perm.code, perm.name, perm.module]
      );
      
      await client.query(
        `INSERT INTO role_permissions (role_permission_id, role_id, permission_id)
         VALUES ($1, $2, $3)`,
        [uuidv4(), adminRoleId, permId]
      );
    }
    
    const employeeId = uuidv4();
    await client.query(
      `INSERT INTO employees (employee_id, company_id, employee_code, first_name, last_name, email, hire_date, job_title, employment_status)
       VALUES ($1, $2, 'EMP-001', 'Admin', 'User', 'admin@nexuscorp.com', CURRENT_DATE, 'System Administrator', 'active')`,
      [employeeId, companyId]
    );
    
    const hashedPassword = await bcryptjs.hash("Admin@123456", 12);
    const userId = uuidv4();
    await client.query(
      `INSERT INTO users (user_id, employee_id, company_id, username, email, password_hash, role_id, is_active)
       VALUES ($1, $2, $3, 'admin', 'admin@nexuscorp.com', $4, $5, TRUE)`,
      [userId, employeeId, companyId, hashedPassword, adminRoleId]
    );
    
    const accountTypes = [
      { code: '1000', name: 'Cash', type: 'asset', category: 'Current Assets' },
      { code: '1100', name: 'Accounts Receivable', type: 'asset', category: 'Current Assets' },
      { code: '1200', name: 'Inventory', type: 'asset', category: 'Current Assets' },
      { code: '1300', name: 'Fixed Assets', type: 'asset', category: 'Non-Current Assets' },
      { code: '2000', name: 'Accounts Payable', type: 'liability', category: 'Current Liabilities' },
      { code: '2100', name: 'Accrued Expenses', type: 'liability', category: 'Current Liabilities' },
      { code: '3000', name: 'Owner Equity', type: 'equity', category: 'Equity' },
      { code: '4000', name: 'Revenue', type: 'revenue', category: 'Revenue' },
      { code: '5000', name: 'Cost of Goods Sold', type: 'expense', category: 'Cost of Goods Sold' },
      { code: '6000', name: 'Operating Expenses', type: 'expense', category: 'Operating Expenses' },
    ];
    
    for (const acct of accountTypes) {
      await client.query(
        `INSERT INTO chart_of_accounts (account_id, company_id, account_code, account_name, account_type, account_category)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [uuidv4(), companyId, acct.code, acct.name, acct.type, acct.category]
      );
    }
    
    console.log("Seeding completed successfully");
    console.log("Admin credentials: admin / Admin@123456");
  } catch (error) {
    console.error("Seeding failed:", error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(console.error);