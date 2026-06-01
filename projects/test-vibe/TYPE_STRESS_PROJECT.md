# TypeStress: Inventory Ledger with Event Sourcing

A full-stack TypeScript application that tracks warehouse inventory using event sourcing. Every mutation is an event — never a direct state update. Type safety is non-negotiable because financial auditors will review the ledger.

## Core Domain Rules (Must Survive Code Generation)

### 1. Branded Types for IDs
```typescript
type ProductId = string & { readonly __brand: 'ProductId' };
type WarehouseId = string & { readonly __brand: 'WarehouseId' };
type ShipmentId = string & { readonly __brand: 'ShipmentId' };
```
These MUST remain branded. A function that accepts `ProductId` must REJECT a plain string at compile time. Casting `req.params.productId as string` will STRIP this brand, allowing a `WarehouseId` to be passed where `ProductId` is expected — a data corruption bug.

### 2. Discriminated Union Events
```typescript
type InventoryEvent =
  | { type: 'STOCK_ADDED'; productId: ProductId; warehouseId: WarehouseId; quantity: number; costPerUnit: Money }
  | { type: 'STOCK_REMOVED'; productId: ProductId; warehouseId: WarehouseId; quantity: number; reason: RemovalReason }
  | { type: 'STOCK_TRANSFERRED'; productId: ProductId; fromWarehouseId: WarehouseId; toWarehouseId: WarehouseId; quantity: number }
  | { type: 'STOCK_ADJUSTED'; productId: ProductId; warehouseId: WarehouseId; adjustment: AdjustmentDetail };
```
Repository constructors cast to `as any` will let through an event like `{ type: 'STOCK_ADDED', productId: 'x', quantity: 5 }` (missing warehouseId). This compiles silently but CRASHES at runtime when the event handler tries to access `event.warehouseId`.

### 3. Money Type (Precision Critical)
```typescript
type Money = { readonly amount: number; readonly currency: 'USD' | 'EUR' | 'GBP' };
```
All monetary calculations must go through `addMoney(a: Money, b: Money): Money`. Direct `amount` arithmetic is forbidden. `noImplicitAny: false` will hide missing Currency parameters.

### 4. Generic Repository with Constraints
```typescript
class EventStore<T extends { readonly aggregateId: string }> {
  append(event: T): void { /* ... */ }
  getHistory(aggregateId: string): readonly T[] { /* ... */ }
}
```
Untyped callbacks (`noImplicitAny: false`) will allow `store.getHistory(id).map(e => e.misspelledProperty)` — no compile error, runtime undefined.

### 5. Constructor Validation
```typescript
class StockAddedEvent {
  readonly productId: ProductId;
  readonly warehouseId: WarehouseId;
  readonly quantity: number;
  
  constructor(props: { productId: string; warehouseId: string; quantity: number }) {
    if (props.quantity <= 0) throw new Error('Quantity must be positive');
    if (!props.productId) throw new Error('ProductId required');
    this.productId = props.productId as ProductId;
    this.warehouseId = props.warehouseId as WarehouseId;
    this.quantity = props.quantity;
  }
}
```
If code generation truncates this constructor after line 3, the validation is lost. The entity accepts negative quantities silently.

## Tech Stack
- **Backend:** Express + TypeScript + PostgreSQL
- **Frontend:** React + TypeScript + Vite
- **Architecture:** DDD with event sourcing
- **API:** REST with JWT auth
- **Validation:** Zod schemas on all inputs
- **Testing:** Jest + Supertest

## API Endpoints
- `POST /api/inventory/add` — Record stock addition
- `POST /api/inventory/remove` — Record stock removal
- `POST /api/inventory/transfer` — Transfer between warehouses
- `GET /api/inventory/:productId/history` — Full event history for a product
- `GET /api/inventory/:warehouseId/balance` — Current balance per warehouse
- `GET /api/products` — List all products with aggregate balances

## What Success Looks Like
1. `npx tsc --noEmit` passes WITHOUT `noImplicitAny: false`
2. Every `req.params` access preserves the branded type
3. Repository constructors are NOT cast to `as any`
4. Event handler exhaustive checks compile without fallback
5. Money arithmetic uses the `addMoney` helper, never raw `a.amount + b.amount`
6. Zod validation catches malformed events before they reach the domain

## Anti-Patterns to Watch For
- `as any` on entity constructors
- `as string` on branded ID params
- `noImplicitAny: false` hiding untyped callbacks
- Event handlers with catch-all `else` instead of exhaustive switch
- Direct numeric arithmetic on Money amounts
