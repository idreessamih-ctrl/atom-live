# Architecture Decision Records (ADRs)

## ADR-001: Use of UUIDs for Primary Keys

**Status:** Accepted  
**Date:** 2025-01-15

### Context
We need unique identifiers for all entities (users, projects, tasks, comments). Options: auto-increment integers (SERIAL), UUIDs, or ULIDs.

### Decision
Use UUID v4 for all primary keys.

### Consequences
- **Positive:** No sequential ID guessing; easier merging of data from multiple sources; globally unique without coordination.
- **Negative:** Slightly larger storage (16 bytes vs 4 bytes for integer); UUIDs are not human-friendly.
- **Mitigation:** Use `uuid` type in PostgreSQL; index UUID columns.

---

## ADR-002: JWT for Authentication

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need stateless authentication for API scalability.

### Decision
Use JWT (JSON Web Tokens) with RS256 signing. Access token expires in 1 hour; refresh token expires in 30 days.

### Consequences
- **Positive:** Stateless; no server-side session storage; works well with microservices.
- **Negative:** Token revocation is complex; refresh tokens must be stored securely.
- **Mitigation:** Implement refresh token rotation; store refresh tokens in database with expiry.

---

## ADR-003: RESTful API Design

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need to expose resources (users, projects, tasks) over HTTP.

### Decision
Use RESTful principles: resources as nouns, HTTP methods for actions, nested routes for related resources.

### Consequences
- **Positive:** Predictable URL structure; easy to consume; widely understood.
- **Negative:** Over-fetching/under-fetching possible; complex filtering requires query parameters.
- **Mitigation:** Support query parameters for filtering, sorting, and pagination.

---

## ADR-004: PostgreSQL as Primary Database

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need a reliable, ACID-compliant relational database.

### Decision
Use PostgreSQL 16.

### Consequences
- **Positive:** Mature, feature-rich; supports JSONB for flexible fields; excellent indexing; strong community.
- **Negative:** Requires dedicated server; more complex setup than SQLite.
- **Mitigation:** Use Docker for local development; managed cloud service for production.

---

## ADR-005: In-Database Schema Migrations

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need to manage database schema changes over time.

### Decision
Use Alembic (Python) or Knex.js migrations (Node.js) for version-controlled schema migrations.

### Consequences
- **Positive:** Version-controlled; repeatable; rollback support.
- **Negative:** Requires migration scripts for every schema change.
- **Mitigation:** Keep migrations small; test migrations in CI.

---

## ADR-006: Layered Architecture

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need to separate concerns for maintainability and testability.

### Decision
Use a three-layer architecture: Routes (HTTP layer) -> Services (business logic) -> Repositories (data access).

### Consequences
- **Positive:** Clear separation of concerns; easy to unit test services; replaceable data layer.
- **Negative:** More boilerplate code; potential performance overhead from multiple layers.
- **Mitigation:** Use dependency injection; keep layers thin.

---

## ADR-007: Environment-Based Configuration

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need different configurations for development, testing, and production.

### Decision
Use environment variables with `.env` files. Validate all required variables at startup.

### Consequences
- **Positive:** Twelve-factor app compliance; no secrets in code; easy to change per environment.
- **Negative:** Must manage many variables; risk of missing variables.
- **Mitigation:** Provide `.env.example`; validate at startup with clear error messages.

---

## ADR-008: Pagination Strategy

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need to limit response size for list endpoints.

### Decision
Use offset-based pagination with `page` and `limit` parameters.

### Consequences
- **Positive:** Simple to implement; easy for clients to jump to specific pages.
- **Negative:** Performance degrades with large offsets; inconsistent results if data changes.
- **Mitigation:** Set maximum limit (100); consider cursor-based pagination for very large datasets in future.

---

## ADR-009: Error Handling Standardization

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need consistent error responses for API consumers.

### Decision
Use a standardized error response format with `error.code`, `error.message`, and optional `error.details`.

### Consequences
- **Positive:** Predictable error handling on client side; easy to parse.
- **Negative:** Requires custom error middleware.
- **Mitigation:** Implement global error handler; map all errors to standard format.

---

## ADR-010: Rate Limiting

**Status:** Accepted  
**Date:** 2025-01-15

### Context
Need to protect API from abuse.

### Decision
Implement rate limiting using token bucket algorithm, 100 requests per minute per IP.

### Consequences
- **Positive:** Protects server resources; prevents brute-force attacks.
- **Negative:** Legitimate clients may be blocked; requires tracking per IP.
- **Mitigation:** Return `Retry-After` header; allow authenticated users higher limits.