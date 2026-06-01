import { createDecipheriv } from 'crypto';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environmental settings from parent server
dotenv.config({ path: path.join(__dirname, '..', '.env') });

function decrypt(text: string): string {
  const masterKey = process.env.SECRETS_MASTER_KEY || '41c0702dd1e5e137fb92a5fd38e6f38b';
  const key = masterKey.slice(0, 32);
  const parts = text.split(':');
  const iv = Buffer.from(parts.shift() as string, 'hex');
  const encText = Buffer.from(parts.join(':'), 'hex');
  const decipher = createDecipheriv('aes-256-cbc', Buffer.from(key), iv);
  let dec = decipher.update(encText);
  dec = Buffer.concat([dec, decipher.final()]);
  return dec.toString();
}

async function triggerAndMonitor() {
  console.log("=== TRIGGERING HONO+SQLITE+DRIZZLE+TRPC WORKFLOW ===");
  
  const rawApiKey = process.env.ATOM_API_KEY || 'd1e5d9dc9423fb16fd9b5171f462a939:976b0cb8e961ec31eca87bc30aecc0c8';
  let token = rawApiKey;
  if (rawApiKey.includes(':')) {
    try {
      token = decrypt(rawApiKey);
    } catch (e) {
      console.warn("Decryption failed, using raw key", e);
    }
  }

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  const projectIdeaPrompt = "create project a backend-only inventory ledger using Hono, SQLite, Drizzle ORM, and tRPC. It must have entities for Warehouse, Product, StockLevel, and AuditLog, and have zero frontend files.\n\n" +
    "🔴 CRITICAL HONO, DRIZZLE, AND TYPE SAFETY MANDATES (MUST FOLLOW):\n" +
    "1. Do NOT use `express-rate-limit` inside Hono as it is incompatible. Instead, implement a clean, lightweight, custom Hono-compatible rate-limiting middleware using a simple in-memory Map. When resolving any rate limiter Promise, call `resolve(void 0)` to satisfy TypeScript compiler arity.\n" +
    "2. In the global error handler (`errorHandler.ts`), when returning JSON responses via `c.json()`, do NOT cast status code variables to Hono's base `StatusCode`. Instead, cast them explicitly to Hono's `ContentfulStatusCode` (e.g., `error.statusCode as import('hono/utils/http-status').ContentfulStatusCode`) to prevent type mismatch compile errors, or fallback to literal number status codes (like 500 or 400).\n" +
    "3. In all route files, ensure parameters extracted from `c.req.param(\"id\")` are default-guarded to avoid `string | undefined` type mismatches. Use the pattern `c.req.param(\"id\") || \"\"`.\n" +
    "4. In entity constructor mappings (like `Product.create`), match required fields exactly. Ensure all fields from the Zod schemas (like `unitOfMeasure`) are explicitly passed with proper defaults (e.g., `validationResult.data.unitOfMeasure || \"unit\"`) so they satisfy the entity type constructor without omission errors.\n" +
    "5. In Drizzle SQLite schema definitions (`schema.ts`), all onDelete and onUpdate foreign key constraints MUST be lowercase (e.g., use `onDelete: \"cascade\"` and `onUpdate: \"cascade\"`). Do NOT use uppercase `\"CASCADE\"` or `\"SET NULL\"` as SQLite type checks restrict them strictly to lowercase strings.\n" +
    "6. In the seed script (`seed.ts`), ensure imports from `./schema` match the actual table names exported in `schema.ts` (e.g., if the schema exports `stockLevels`, do not import `warehouseProducts` or mismatched table names). Seed insertion records must strictly match the database types (e.g. matching string IDs and correct integer fields).\n" +
    "7. In the entry point (e.g. `src/index.ts` or `src/server.ts`), ensure imports from `./middleware/rateLimiter` and `./middleware/errorHandler` match the exact exported names from those files (e.g. import `errorHandler` if the file exports `errorHandler`, do not import `globalErrorHandler` unless exported; if `rateLimiter.ts` exports `createRateLimiter`, import it and call it to set up the middleware).\n" +
    "8. In the audit logs router/controller/repository, do not re-assign type-narrowed Drizzle select queries to variables typed as base select queries, to avoid type mismatch errors. Instead, construct where conditions dynamically in an array and await the query conditionally (e.g., `const logs = await (conditions.length > 0 ? query.where(and(...conditions)) : query)`).\n" +
    "9. When configuring `better-sqlite3` and `drizzle` in `src/db/index.ts`, do NOT pass a `pragma` object option directly into the `new Database(...)` constructor options (it is invalid and causes TS2353). Instead, run pragmas using `sqlite.pragma('journal_mode = WAL')` and `sqlite.pragma('foreign_keys = ON')` directly on the instance.\n" +
    "10. In the seeding script (`seed.ts` or `src/db/seed.ts`), all inserted records MUST match the strict database types. Explicitly include a unique string ID (like a UUID) for every row since text primary keys require explicit values. Also, ensure boolean fields stored as integers in SQLite schemas (like `isActive: integer('is_active')`) are seeded with numeric values (e.g. `1` for active, `0` for inactive) instead of boolean literals.\n" +
    "11. When defining and invoking custom rate limiting middleware (e.g. `createRateLimiter` in `rateLimiter.ts` and `index.ts`), ensure that the arguments passed to the creator match the function signature exactly (e.g. if the creator expects a single options object like `createRateLimiter({ windowMs: 60000, maxRequests: 100 })`, invoke it as such, do NOT pass positional numbers like `createRateLimiter(60000, 100)`).\n" +
    "12. To absolutely prevent LLM generation output truncation (which causes files like `productService.ts` to end abruptly in the middle and fail compilation with TS1005), always keep services, repositories, and controllers extremely clean, concise, and focused. Avoid unnecessary verbose comments, redundant logic, or overly long boilerplate code in all files.\n" +
    "13. When using Zod schemas for type annotations in functions or variables, never use the schema value directly as a type (e.g. do NOT use `data: ProductSchema`). Instead, always use Zod's `z.infer<typeof ProductSchema>` to extract the TypeScript type from the schema value.\n" +
    "14. Ensure absolute consistency between the Drizzle database schema (`schema.ts`) and repository methods. Never attempt to query, filter, or reference non-existent columns (like `warehouseId` or `productId` on the `auditLogs` table) in repositories or routes if those columns are not explicitly defined in the schema table definitions.\n" +
    "15. In all custom Hono middleware functions (like authorization or rate limiters), ensure every single code path explicitly returns a value. If some paths return a JSON response (like `return c.json(...)`), the continuation path must explicitly return the next middleware call: use `return await next();` (or `return next()`) instead of a plain `await next();` to prevent TS7030 implicit-return type failures.\n" +
    "16. When casting status codes in JSON responses, never reference `ContentfulStatusCode` or `StatusCode` types without explicitly importing them, or simply use the inline namespace: `as import('hono/utils/http-status').ContentfulStatusCode`.\n" +
    "17. When inserting or updating database records using Drizzle ORM (e.g. `db.insert(auditLogs).values(...)`), the inserted object literal must strictly contain ONLY the columns defined in the table schema in `schema.ts`. Verify every property (such as `oldValues`, `newValues`, `performedBy`, `ipAddress` on `auditLogs`) and ensure they match the actual defined columns (like `changes` or `userId`) exactly.\n" +
    "18. When representing domain entities, be absolutely consistent in how you define and instantiate them. If you define entities as simple Zod-inferred types (like `export type AuditLog = z.infer<typeof AuditLogSchema>`), never attempt to call class-like methods on them (like `AuditLog.create(data)` or `entity.toJSON()`). Instead, treat them as Plain Old JavaScript Objects (POJOs), instantiate them as raw object literals, and pass them directly to database queries.\n" +
    "19. In the seeding script (`seed.ts`), if you need to reference seeded row properties, use the array returned by the insert statement (e.g. `const [seededWarehouse] = await db.insert(warehouses).values(...).returning();` and reference `seededWarehouse.id`). If you do NOT need to reference the seeded row properties later in the script, do NOT assign the insert statement to any variable (e.g. just do `await db.insert(stockLevels).values(...);` without assignment) to prevent TS6133 unused-local compile failures.\n" +
    "20. Ensure all variables declared, imported, or referenced in ANY file (including migrations, db configuration, repositories, routers, etc.) are actively used, and delete any unused imports (like `SQL` from `drizzle-orm`) to avoid compilation failures under strict unused-local and unused-import rules.\n" +
    "21. When inserting or updating values in Drizzle ORM tables, check the table definition for any columns marked with `.notNull()`. You MUST never assign `|| null` or a nullable value to these properties in your insert object (e.g. do NOT write `performedBy: data.performedBy || null` if `performedBy` is notNull). Instead, always fall back to a strict non-null default value (e.g. `performedBy: data.performedBy || \"system\"` or `|| \"\"`) to avoid Drizzle's strict overload type mismatch errors.\n" +
    "22. When constructing dynamic where conditions in Drizzle queries (like `and(...conditions)`), ensure the `conditions` array is typed as `any[]` or `SQL[]` (or cast to `any[]`). Do NOT cast the array to `[unknown, ...unknown[]]` or similar `unknown` patterns, as this triggers type errors during compilation.\n" +
    "23. When accessing environment configuration properties (like `DATABASE_URL` from a Zod schema defined in `environment.ts`), match the shape exactly. If the schema has a flat structure (e.g. `DATABASE_URL: z.string()`), do NOT attempt to access it as a nested property (like `config.database.url`). Use `config.DATABASE_URL` directly.\n" +
    "24. When invoking database migration functions (like `runMigrations`), check if they are asynchronous (returning a Promise) or synchronous (returning `void`). If they are synchronous (like better-sqlite3 migrations), do NOT call `.catch()` on their result. Instead, wrap the call in a standard synchronous `try {} catch (error) {}` block.\n" +
    "25. When defining Hono dependencies in `package.json`, always use Hono version `^4.0.0` (or `\"hono\": \"^4.0.0\"`) to resolve peer dependencies cleanly with `@hono/node-server` and prevent npm install ERESOLVE unable to resolve dependency tree failures.\n" +
    "26. Ensure absolute consistency between Drizzle database schemas and domain entities/repositories nullability. If a database column in `schema.ts` is nullable (e.g., `maxQuantity: integer('max_quantity')` without `.notNull()`), the corresponding Zod schema property in the entity MUST also be marked as nullable (e.g., `maxQuantity: z.number().int().min(0).nullable()`) to prevent TypeScript compilation errors (Type 'number | null' is not assignable to type 'number'). Alternatively, mark the column as `.notNull().default(0)` in the Drizzle schema.\n" +
    "27. Ensure all seed data and database records strictly match the nullability and type structures defined in the entities and database schemas, with absolutely zero unused parameters or imports.\n" +
    "28. Always generate and place files strictly in the exact directory paths specified in the Phase 3 architecture layout. Do NOT change paths or try to create redundant duplicate directories or files (like placing routes in both `src/routes` and `src/routers`). This prevents casing and import path mismatches.\n" +
    "29. Ensure all imports in files like `src/db/migrate.ts`, `src/db/seed.ts`, repositories, and controllers are 100% actively used. Proactively clean up and delete unused imports (such as unused `Database` from `better-sqlite3` or `SQL` from `drizzle-orm`) to prevent TS6133 compilation failures.\n" +
    "30. The `auditLogs` table has columns `id`, `entityType`, `entityId`, `action`, `changes`, `performedBy`, `ipAddress`, and `createdAt` in `schema.ts`. Repository insertions for `auditLogs` must map exactly to these columns; do NOT attempt to insert non-existent columns (like `timestamp`, `performedAt`, `oldValues`, or `newValues`) to avoid TS2769 overload signature errors.\n" +
    "31. The global error handler in Hono must be passed directly to `app.onError((err, c) => ...)` inline, allowing Hono to automatically and cleanly infer the types of `err` and `c` without requiring any explicit type annotations or casts. Do NOT wrap it in a middleware-style generator.\n" +
    "32. To achieve zero `as any` in all Hono context variable access and fully type-safe routes, define a clean `AppEnv` type: `export type AppEnv = { Variables: { user: { userId: string; role: string; } } }`. Then pass it when instantiating the Hono app and every router instance: `const app = new Hono<AppEnv>()` and `const router = new Hono<AppEnv>()`. This allows calling `c.set(\"user\", decoded)` and `c.get(\"user\")` with zero type-casting.\n" +
    "33. In `package.json`, when using SQLite, always specify 'better-sqlite3': '^11.3.0' (or a modern 11.x version) to ensure prebuilt binaries are available for Node 22+ environments and to avoid node-gyp compilation failures on Alpine/musl systems.\n" +
    "34. In the environment configuration (`src/config/environment.ts`), when parsing configuration properties with Zod, do NOT use `safeParse(process.env)` followed by accessing `.data` directly without checking `.success`. Instead, parse the schema using `EnvironmentSchema.parse(process.env)` directly to cleanly handle throw-on-error and guarantee a fully typed, non-undefined environment config, avoiding TS18048 errors.\n" +
    "35. Always define, configure, and export the database `db` instance inside `src/db/index.ts` ONLY. Do NOT create `src/config/database.ts` or empty `src/db/index.ts` files. All repository, service, seed, and migration files must import `db` strictly from `src/db` (e.g. `import { db } from \"../db\"` or `import { db } from \"./db\"`).\n" +
    "36. In `tsconfig.json`, ensure that `compilerOptions.module` and `compilerOptions.moduleResolution` are 100% compatible. For pure Node ESM setups, set `\"module\"`: `\"ESNext\"` and `\"moduleResolution\"`: `\"node\"` (or `\"node10\"`) to enable clean, standard, extensionless relative imports without triggering TS2835 errors. Do NOT use `\"NodeNext\"` or `\"Node16\"`.\n" +
    "37. In `src/db/seed.ts`, if you need to reference seeded row properties (such as seeding audit logs for a product, warehouse, or stock level), always capture the seeded results by calling `.returning()` on the insert statement and assigning them to a unique array variable (e.g. `const seededStockLevels = await db.insert(stockLevels).values(...).returning();`), and then index that array (e.g. `seededStockLevels[0].id`). Never attempt to index the Drizzle table schema objects (like `warehouses` or `stockLevels`) directly, as they are SQLiteTable schema definitions, not array values.\n" +
    "38. In all Zod schemas representing domain entities (like `ProductSchema`, `WarehouseSchema`, `StockLevelSchema`, `AuditLogSchema`), properties representing server-generated database columns like primary key `id`, `createdAt`, and `updatedAt` MUST be defined as strictly required (e.g., `id: z.string().uuid()` and `createdAt: z.string()`, without `.optional()`). For API request payload validation, define separate input schemas (e.g. `CreateProductSchema` or `UpdateProductSchema`), or use Zod's `.omit()` or `.partial()` utility methods. This guarantees that the inferred entity types have non-optional primary keys and timestamps, preventing TS2769 Drizzle insertion type mismatches.\n" +
    "39. When generating UUIDs, always import and use `v4 as uuidv4` from the `'uuid'` package instead of referencing `crypto.randomUUID()`, to prevent compile errors due to missing global `crypto` type declarations.\n" +
    "40. If you have a self-referencing foreign key column in a Drizzle schema (e.g., `parentId` referencing the same table `categories`), always type the target reference arrow function using `any` (e.g., `((): any => categories.id)`) to avoid circular type inference TS7022 errors.\n" +
    "41. To access Hono's custom context variables set by previous middleware (like `c.get(\"user\")`) with 100% type safety and zero type casting, add Hono's `ContextVariableMap` type augmentation directly inside the auth middleware file (e.g., `declare module \"hono\" { interface ContextVariableMap { user: JwtPayload } }`).\n" +
    "42. When calling Hono's `serve()` function (from `@hono/node-server`), always convert the configured `PORT` string to an integer (e.g., `parseInt(config.PORT, 10)`) as `serve()` strictly expects a `number` port.\n" +
    "43. For every update entity Zod schema you create (e.g. `UpdateProductSchema`), always explicitly define and export its corresponding TypeScript input type (e.g., `export type UpdateProductInput = z.infer<typeof UpdateProductSchema>`) to make partial schemas cleanly available to services.\n" +
    "44. If entities extend or implement a `BaseEntity` requiring both `createdAt` and `updatedAt` properties, ensure that every table in your database schema and every domain entity class contains BOTH `createdAt` and `updatedAt` properties and that they are mapped and seeded consistently.\n" +
    "45. Be extremely meticulous about imports. Never generate or leave unused imports (like unused `and`, `SQL`, or DTO types) in any file, as TS6133 compiler checks will fail the compilation. Proactively clean them up.";

  // 1. Post to chat endpoint to trigger workflow creation
  const chatRes = await fetch('http://127.0.0.1:3001/api/chat', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      messages: [
        { role: 'user', content: projectIdeaPrompt }
      ],
      projectId: 'new'
    })
  });

  if (!chatRes.ok) {
    const errorText = await chatRes.text();
    throw new Error(`Failed to post to chat API: ${chatRes.status} ${chatRes.statusText} - ${errorText}`);
  }

  const responseText = await chatRes.text();
  console.log("Raw SSE response:\n", responseText);

  // Parse workflow ID from reply text in the SSE stream
  const match = responseText.match(/Workflow ID: (\d+)/);
  let wfId: number | null = null;
  if (match && match[1]) {
    wfId = parseInt(match[1]);
  } else {
    // Fallback search
    console.log("Searching workflows list...");
    const listRes = await fetch('http://127.0.0.1:3001/api/workflows', {
      headers: authHeaders
    });
    const listData = await listRes.json() as { workflows: any[] };
    if (listData.workflows && listData.workflows.length > 0) {
      // Get the most recent running one
      const runningWf = listData.workflows.find(w => w.status === 'running');
      if (runningWf) wfId = runningWf.id;
    }
  }

  if (!wfId) {
    console.error("❌ No active running workflow found!");
    process.exit(1);
  }

  console.log(`\n🎉 Workflow #${wfId} successfully active! Monitoring progress...\n`);

  // 3. Poll workflow details until completed or failed
  const maxPolls = 150;
  for (let i = 0; i < maxPolls; i++) {
    const detailRes = await fetch(`http://127.0.0.1:3001/api/workflows/${wfId}`, {
      headers: authHeaders
    });
    if (!detailRes.ok) {
      console.log(`Failed to fetch details: ${detailRes.statusText}`);
      await new Promise(r => setTimeout(r, 5000));
      continue;
    }

    const detailData = await detailRes.json() as { workflow: any; phases: any[] };
    const wf = detailData.workflow;
    const phases = detailData.phases || [];

    console.log(`[Poll ${i + 1}] Status: ${wf.status} | Active Phase Num: ${wf.current_phase + 1}`);
    
    // Print summary of phases
    for (const ph of phases) {
      console.log(`  Phase ${ph.phase_number}: ${ph.phase_name} -> ${ph.status}`);
      if (ph.phase_number === 5 && ph.status === 'done') {
        console.log(`    ℹ️ Phase 5 output details: ${ph.output?.slice(0, 80)}`);
      }
      if (ph.phase_number === 13 && ph.status === 'done') {
        console.log(`    🎉 Verification succeeded! Output summary:`);
        console.log(ph.output?.slice(-800));
      }
      if (ph.status === 'failed') {
        console.error(`  ❌ Phase ${ph.phase_number} failed! Error:`);
        console.error(ph.output);
        process.exit(1);
      }
    }

    if (wf.status === 'completed') {
      console.log(`\n🎉 WORKFLOW COMPLETED SUCCESSFULLY! All 13 phases completed.`);
      break;
    }
    if (wf.status === 'failed') {
      console.error(`\n❌ WORKFLOW FAILED! Check logs.`);
      process.exit(1);
    }

    // Wait 8 seconds
    await new Promise(r => setTimeout(r, 8000));
  }
}

triggerAndMonitor().catch(e => {
  console.error("Test execution crashed:", e);
  process.exit(1);
});
