export enum EventType {
  // Sales Events
  ORDER_CREATED = 'sales.order.created',
  ORDER_CONFIRMED = 'sales.order.confirmed',
  ORDER_SHIPPED = 'sales.order.shipped',
  ORDER_INVOICED = 'sales.order.invoiced',
  ORDER_PAID = 'sales.order.paid',
  
  // Procurement Events
  PO_CREATED = 'procurement.po.created',
  PO_APPROVED = 'procurement.po.approved',
  PO_RECEIVED = 'procurement.po.received',
  
  // Inventory Events
  STOCK_RECEIVED = 'inventory.stock.received',
  STOCK_ISSUED = 'inventory.stock.issued',
  STOCK_TRANSFERRED = 'inventory.stock.transferred',
  STOCK_ADJUSTED = 'inventory.stock.adjusted',
  LOW_STOCK_ALERT = 'inventory.stock.low',
  
  // Manufacturing Events
  WORK_ORDER_CREATED = 'manufacturing.work.order.created',
  WORK_ORDER_STARTED = 'manufacturing.work.order.started',
  WORK_ORDER_COMPLETED = 'manufacturing.work.order.completed',
  MATERIAL_CONSUMED = 'manufacturing.material.consumed',
  
  // HR Events
  EMPLOYEE_ONBOARDED = 'hr.employee.onboarded',
  EMPLOYEE_TERMINATED = 'hr.employee.terminated',
  PAYROLL_PROCESSED = 'hr.payroll.processed',
  LEAVE_APPROVED = 'hr.leave.approved',
  
  // Finance Events
  JOURNAL_POSTED = 'finance.journal.posted',
  PAYMENT_RECEIVED = 'finance.payment.received',
  PAYMENT_MADE = 'finance.payment.made',
  RECONCILIATION_COMPLETED = 'finance.reconciliation.completed',
  BUDGET_EXCEEDED = 'finance.budget.exceeded',
  
  // Project Events
  PROJECT_CREATED = 'project.created',
  PROJECT_COMPLETED = 'project.completed',
  TASK_COMPLETED = 'project.task.completed',
  MILESTONE_REACHED = 'project.milestone.reached',
  TIMESHEET_SUBMITTED = 'project.timesheet.submitted'
}

export interface EventPayload {
  eventId: string;
  eventType: EventType;
  source: string;
  timestamp: Date;
  correlationId: string;
  causationId?: string;
  data: Record<string, unknown>;
  metadata?: {
    userId?: string;
    companyId?: string;
    ipAddress?: string;
    userAgent?: string;
  };
}