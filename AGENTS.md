# Atom IDE - Project Instructions

## ⚠️ MANDATORY FIRST STEP

**Before writing ANY code, read `CONSTRAINTS.md` in full.**
It documents every failure we've already fixed — environment limitations,
forbidden patterns, and required conventions. Builds that ignore it WILL fail.

## CI/CD and Operations

- Atom is deployed on a Contabo VPS. Path: /opt/atom-release
- Container names use the prefix `atom_`, e.g., `atom_app`, `atom_db`, `atom_proxy`.
- We use direct `pg` queries. NO Prisma ORM ever!

## CRITICAL RULE: ATOM ≠ DOMAIN-HUNT

- Domain-Hunt is a completely separate project from Atom. They share zero code, zero infrastructure, and zero naming. Any cross-contamination is a bug.
- Never use domain-hunt, domainhunt, domain_hunt, or DomainHunt in any Atom file, variable, container name, URL, path, or configuration. 
- Atom uses `atom`, `atom-ide`, or `Atom` as its identifiers. 
- If you find domain-hunt references in Atom code, remove them and replace with atom equivalents.

## DB Init Best Practices

- Wait for tables to be created before altering them.
- `pg.ts` should be statically imported (e.g. `import { pool } from './src/lib/pg.ts'`). Dynamic imports (`await import('./src/lib/pg.ts')`) fail silently in Docker production!
