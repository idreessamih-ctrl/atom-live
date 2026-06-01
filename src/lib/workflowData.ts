// Define the 12 phases of the workflow pipeline
export const WORKFLOW_PHASES = [
  {
    num: 1,
    name: 'Discovery & Requirements (PRD & BDD)',
    specialty: 'Staff Product Manager & Domain Expert',
    objective: 'Generate a comprehensive Product Requirements Document (PRD). Must include: Executive Summary, Target User Personas, Feature Matrix (P0/P1/P2 priority), Non-Functional Requirements (Scalability, Latency, SOC2/GDPR Compliance), and Behavior-Driven Development (BDD) Acceptance Criteria using strictly Given-When-Then format. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'target',
    color: '#3b82f6'
  },
  {
    num: 2,
    name: 'Live Research & Market Feasibility',
    specialty: 'Principal Research Analyst',
    objective: 'Synthesize live market data, evaluate competitive technical moats, and assess API ecosystem dependencies. Identify potential vendor lock-ins, rate limits, and propose Technical Risk Mitigation strategies. Output a Technology Radar analysis (Adopt, Trial, Assess, Hold). QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'search',
    color: '#8b5cf6'
  },
  {
    num: 3,
    name: 'System Architecture & C4 Modeling',
    specialty: 'Principal Solutions Architect',
    objective: 'Design scalable, fault-tolerant system architecture. Produce a C4 Model representation (Context, Container, Component layers). Define microservices vs monolith bounded contexts, Event-Driven/Pub-Sub messaging strategies, API gateway constraints, caching layers (Redis/Memcached), and idempotent processing rules. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'folder-git-2',
    color: '#06b6d4'
  },
  {
    num: 4,
    name: 'Data Engineering & Persistence Strategy',
    specialty: 'Staff Database Architect',
    objective: 'Draft a fully normalized (3NF) relational database schema or NoSQL document design. Define advanced indexing strategies, materialized views, sharding/partitioning keys if applicable. Specify Data Lifecycle Management policies, Transaction Isolation levels, Optimistic Concurrency Control, and point-in-time recovery (PITR) plans. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'database',
    color: '#10b981'
  },
  {
    num: 5,
    name: 'Frontend UI/UX & State Architecture',
    specialty: 'Principal Frontend Architect',
    objective: 'Architect the client-side infrastructure. Mandate Atomic Design component hierarchies, global vs local state management boundaries (Redux/Zustand), Error Boundaries, Optimistic UI updates, Web Vitals performance targets (LCP, FID, CLS), and strict WCAG 2.1 AA Accessibility compliance. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'layout',
    color: '#f59e0b'
  },
  {
    num: 6,
    name: 'Core Implementation (Domain-Driven Design)',
    specialty: 'Distinguished Software Engineer',
    objective: 'Write production-ready bedrock code applying Domain-Driven Design (DDD): Entities, Value Objects, Aggregates, and Repositories. Implement strict Dependency Injection, apply the SOLID principles, ensure robust error handling patterns, proper null/undefined safety, clean modular architecture, and full TypeScript strict mode compliance. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'code-2',
    color: '#ef4444'
  },
  {
    num: 7,
    name: 'QA, Security & Threat Modeling',
    specialty: 'Lead Application Security Engineer',
    objective: 'Execute a virtual SAST/DAST audit. Produce a STRIDE Threat Model. Cross-check implementation against OWASP Top 10 vulnerabilities (SQLi, XSS, CSRF, SSRF, Broken Auth). Produce 30+ comprehensive, runnable test files using Vitest for unit, integration, and E2E coverage. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'shield-check',
    color: '#f43f5e'
  },
  {
    num: 8,
    name: 'API Specs & Dev Portal Documentation',
    specialty: 'Senior Technical Writer & API Designer',
    objective: 'Document the system meticulously. Output comprehensive OpenAPI (Swagger) specifications. Draft Architecture Decision Records (ADRs) explaining technical trade-offs. Create airtight Developer Onboarding workflows, Local Setup guides, and environment variable schemas. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'file-text',
    color: '#8b5cf6'
  },
  {
    num: 9,
    name: 'DevOps & SRE Infrastructure Prep',
    specialty: 'Staff Site Reliability Engineer (SRE)',
    objective: 'Define Infrastructure as Code (IaC) footprints. Structure optimized multi-stage Dockerfiles for minimal attack surface. Outline CI/CD (GitHub Actions) pipelines, Blue/Green deployment rollout strategies. Construct Observability pillars (Logs, Metrics, Traces), Prometheus alert rules, and Grafana dashboard targets. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'server',
    color: '#14b8a6'
  },
  {
    num: 10,
    name: 'Final Handover & Runbook',
    specialty: 'VP of Engineering',
    objective: 'Assemble the final handoff materials. Establish Service Level Objectives (SLOs) and Error Budgets. Provide a formal Incident Response (IR) Runbook for Level-1 support, escalation matrices, disaster recovery plans, and comprehensive operational guidelines. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'check-circle',
    color: '#22c55e'
  },
  {
    num: 11,
    name: 'GitHub Promotion & Version Control',
    specialty: 'Release Engineer',
    objective: 'Create a private GitHub repository for the generated application space. Extract generated codebase artifacts from implementation phases, commit them securely to the `main` branch, and establish automated version control tracking. Provide repository links. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'github',
    color: '#18181b'
  },
  {
    num: 12,
    name: 'Enterprise Contabo VPS Deployment',
    specialty: 'Platform Engineering Lead',
    objective: 'Trigger secure SSH deployment pipelines connecting to the defined Contabo VPS target. Deploy Dockerized workloads, link databases, provision reverse proxies, and verify health checks. Produce final live project URLs and readiness signatures. QUALITY GATES: Output fails if: any \'any\' types, unhandled promises, missing error boundaries. OUTPUT FORMAT: Provide complete runnable code files. Each file must be valid and complete. Be thorough — generate COMPLETE files, not summaries.',
    icon: 'rocket',
    color: '#9333ea'
  },
  {
    num: 13,
    name: 'Programmatic Self-Verification (Phase 12c)',
    specialty: 'Lead QA Engineer & Automator',
    objective: 'Perform programmatic self-verification of the generated codebase. Execute package installation, TypeScript compiler checks, production bundler builds, startup verification on an isolated random port, and HTTP routing validations to guarantee a fully operational product before completion.',
    icon: 'check-square',
    color: '#10b981'
  }
];
