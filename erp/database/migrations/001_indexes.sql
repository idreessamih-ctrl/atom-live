-- Core Foundation Indexes
CREATE INDEX idx_companies_tenant ON companies(tenant_id) WHERE is_deleted = false;
CREATE INDEX idx_departments_company ON departments(company_id, parent_department_id) WHERE is_deleted = false;
CREATE INDEX idx_employees_company ON employees(company_id, department_id, employment_status) WHERE is_deleted = false;
CREATE INDEX idx_employees_search ON employees USING gin(to_tsvector('english', first_name || ' ' || last_name || ' ' || email));
CREATE INDEX idx_users_company ON users(company_id, email) WHERE is_active = true;
CREATE INDEX idx_roles_company ON roles(company_id, is_system);
CREATE INDEX idx_permissions_role ON permissions(role_id, resource, action);
CREATE INDEX idx_audit_logs_company ON audit_logs(company_id, timestamp DESC) WHERE is_deleted = false;
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource, resource_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, timestamp DESC);

-- Finance Indexes
CREATE INDEX idx_coa_company ON chart_of_accounts(company_id, parent_account_id) WHERE is_active = true;
CREATE INDEX idx_coa_code ON chart_of_accounts(company_id, account_code);
CREATE INDEX idx_journal_entries_company ON journal_entries(company_id, entry_date DESC, status);
CREATE INDEX idx_journal_entries_number ON journal_entries(company_id, journal_number);
CREATE INDEX idx_journal_lines_entry ON journal_lines(journal_entry_id);
CREATE INDEX idx_journal_lines_account ON journal_lines(account_id, entry_date);
CREATE INDEX idx_ap_invoices ON accounts_payable(company_id, supplier_id, status, due_date);
CREATE INDEX idx_ar_invoices ON accounts_receivable(company_id, customer_id, status, due_date);
CREATE INDEX idx_reconciliation ON bank_reconciliation(company_id, bank_account_id, statement_date);
CREATE INDEX idx_budgets ON budgets(company_id, fiscal_year, status);

-- Inventory Indexes
CREATE INDEX idx_products_company ON products(company_id, category_id, sku) WHERE is_active = true;
CREATE INDEX idx_products_search ON products USING gin(to_tsvector('english', name || ' ' || description));
CREATE INDEX idx_stock_movements_company ON stock_movements(company_id, movement_type, created_at DESC);
CREATE INDEX idx_stock_movements_product ON stock_movements(product_id, warehouse_id, created_at DESC);
CREATE INDEX idx_stock_movements_reference ON stock_movements(reference_type, reference_id);
CREATE INDEX idx_warehouse_zones ON warehouse_zones(warehouse_id, parent_zone_id);

-- Sales Indexes
CREATE INDEX idx_customers_company ON customers(company_id, email) WHERE is_active = true;
CREATE INDEX idx_sales_orders_company ON sales_orders(company_id, status, order_date DESC);
CREATE INDEX idx_sales_orders_customer ON sales_orders(customer_id, status);
CREATE INDEX idx_sales_orders_number ON sales_orders(company_id, order_number);
CREATE INDEX idx_sales_order_lines_order ON sales_order_lines(sales_order_id);
CREATE INDEX idx_invoices_company ON invoices(company_id, status, invoice_date DESC);
CREATE INDEX idx_invoices_customer ON invoices(customer_id, status);
CREATE INDEX idx_price_lists ON price_lists(company_id, product_id, effective_date);

-- Procurement Indexes
CREATE INDEX idx_suppliers_company ON suppliers(company_id, email) WHERE is_active = true;
CREATE INDEX idx_purchase_orders_company ON purchase_orders(company_id, status, order_date DESC);
CREATE INDEX idx_purchase_orders_supplier ON purchase_orders(supplier_id, status);
CREATE INDEX idx_purchase_orders_number ON purchase_orders(company_id, po_number);
CREATE INDEX idx_goods_receipts_po ON goods_receipts(purchase_order_id);
CREATE INDEX idx_goods_receipts_product ON goods_receipts(product_id, received_date DESC);

-- Manufacturing Indexes
CREATE INDEX idx_bom_company ON bills_of_material(company_id, product_id, version) WHERE is_active = true;
CREATE INDEX idx_bom_components ON bom_components(bom_id, component_product_id);
CREATE INDEX idx_work_orders_company ON work_orders(company_id, status, scheduled_start_date);
CREATE INDEX idx_work_orders_product ON work_orders(product_id, status);
CREATE INDEX idx_quality_inspections ON quality_inspections(work_order_id, inspection_date);

-- Project Management Indexes
CREATE INDEX idx_projects_company ON projects(company_id, status, start_date);
CREATE INDEX idx_projects_manager ON projects(manager_id, status);
CREATE INDEX idx_tasks_project ON tasks(project_id, parent_task_id, status);
CREATE INDEX idx_tasks_assignee ON tasks(assigned_to, status, due_date);
CREATE INDEX idx_milestones_project ON milestones(project_id, target_date);
CREATE INDEX idx_timesheets_employee ON timesheets(employee_id, date DESC, status);
CREATE INDEX idx_timesheets_project ON timesheets(project_id, task_id, date DESC);
CREATE INDEX idx_expenses_project ON expenses(project_id, status, expense_date DESC);

-- Composite Indexes for Common Queries
CREATE INDEX idx_dashboard_sales ON sales_orders(company_id, status, order_date) 
    INCLUDE (total_amount, paid_amount);
CREATE INDEX idx_dashboard_inventory ON stock_movements(product_id, created_at) 
    INCLUDE (quantity, unit_cost) WHERE movement_type IN ('receipt', 'issue');
CREATE INDEX idx_financial_report ON journal_lines(account_id, entry_date) 
    INCLUDE (debit_amount, credit_amount);