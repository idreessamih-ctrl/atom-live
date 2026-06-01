# Project Atom: Enterprise Agentic Platform Roadmap

> **Status:** Active Implementation
> **Objective:** Transition Domain Hunt Studio / Universal Agent IDE into a zero-dependency, hyper-scale AI platform based on the Project Atom architectural blueprint.

## Phase 1: Hatchet Orchestration Migration & Foundation
- [x] **Install Hatchet SDK**: Replace BullMQ/Redis reliance with `@hatchet-dev/typescript-sdk` for durable state machine execution.
- [x] **Configure Hatchet Client**: Setup `src/lib/hatchet.ts` for workflow definitions and connection bridging.
- [x] **Migrate Core Pipeline to DAGs**: Convert the existing linear `pipeline.ts` (the 10-step sequential process) into a deterministic Hatchet workflow (DAG) with discrete steps capable of autonomous retries and state persistence.
- [x] **Docker Compose Pre-requisites**: Ensure Docker Compose is prepped for Hatchet Engine injection if needed, though we will first focus on the application layer integration assuming an external or standard Hatchet broker.


## Phase 2: Security & Zero-Trust Infrastructure
- [x] **SOPS Secrets Integration**: Move from raw `.env` definitions to stateless `sops` configurations in the CI/CD deployment workflow.
- [x] **Promptfoo Red-Teaming**: Add `promptfoo` tests into the CI/CD pipeline to block prompt injection PRs.

## Phase 3: GraphRAG & Deterministic AST Architecture
- [x] **ArcadeDB Integration**: Introduce `arcadedb` drivers and prepare the graph persistence layer.
- [x] **Tree-sitter Parsing**: Replace naive RAG chunks with deep AST extractions.

## Phase 4: Advanced Multiplayer & Sandbox Execution
- [x] **Flintlock/Cloud Hypervisor Integration**: Move AI execution code out of standard node instances into hardware-isolated MicroVM APIs (or prepare the stubs for Flintlock over gRPC).
- [x] **Yjs Real-Time State**: Bind the code editor and frontend elements natively with `yjs` CRDTs instead of standard web-socket diffs.

## Phase 5: Extreme Scaling & Advanced Mitigation
- [x] **Directive 1: Yjs State Compaction**: Implement Out-of-Band Yjs State Compaction and Hydration via S3/Blob storage.
- [x] **Directive 2: eBPF VM Escape Detection**: Deploy eBPF-based VM Escape Detection on virtio-vsock (stubs).
- [x] **Directive 3: AST Sanitization**: Enforce Deterministic AST GraphRAG Sanitization via NATS and Promptfoo middleware.
- [x] **Directive 4: PMEM MicroVM Snapshots**: Transition to PMEM-Backed Snapshot Restoration for MicroVMs (stubs).
- [x] **Directive 5: Zero-Trust WebSocket**: Implement JWT-based Zero-Trust WebSocket Handshake Protocols.
- [x] **Directive 6: Redis Routing Backplane**: Architect a Multi-Tier Redis Routing Backplane.
- [x] **Directive 7: Decoupled Hatchet**: Decouple Hatchet Scheduling and Integrate Target Queuing (e.g. NATS).
- [x] **Directive 8: Network Layer Abstraction**: Abstract the Network Layer via virtio-vsock Proxies.
- [x] **Directive 9: Y.Map Middleware**: Implement Y.Map Alternate-Insertion Middleware to batch LLM edits.
- [x] **Directive 10: Kafka-to-ArcadeDB Pipeline**: Deploy an Asynchronous Kafka/NATS-to-ArcadeDB Ingestion Pipeline for ASTs.

## Phase 6: The Autonomous Generative Studio (2D Vector & UI/UX)
- [x] **Directive 11: Programmatic SVG Synthesis**: Integrate StarVector and OmniSVG for headless, code-based vector generation, bypassing bezier artifacting via specialized vLLM backends.
- [x] **Directive 12: Unified Raster & Typography Engine**: Deploy Wan-Image (Wan-Alpha) for native transparent alpha-channel generation and Qwen-Image 2512 for flawless bilingual typography synthesis in UI assets.
- [x] **Directive 13: Generative UI Compilation**: Connect OpenUI DSL generation with F2CAGENT (Figma-to-Code mapping) and `shadcn/ui` v4 AI-context packs for deterministic UI translation without hallucination.

## Phase 7: The 3D/4D Volumetric & Kinetic Engineering Studio
- [x] **Directive 14: Direct Engine 3D Generation**: Implement Hunyuan3D-2.5 and Trellis-MCP to automate Text-to-3D, generating engine-ready `.glb` assets with full physical PBR material maps separated via Patina.
- [x] **Directive 15: S^3 Field Auto-Rigging**: Deploy AniGen and UniRig to procedurally generate shapes, skeletons, and skinning weights in one flow, ensuring contiguous kinematic chains for any entity topology.
- [x] **Directive 16: Cinematic & Sprite Orchestration**: Incorporate Open-Sora 2.0 for physical-consistent video rendering and Agent-Sprite-Forge for mathematically sliced, engine-ready 2D game sprites.
- [x] **Directive 17: Scriptable physics & Mo-Cap**: Tie SMPL-X anthropomorphic skeletons to generation models and utilize PhysTalk to script interactive 3D Gaussian Splatting physics directly via Python.

## Phase 8: Protocol Omnipotence (MCP & Headless Orchestration)
- [x] **Directive 18: Universal 3D-MCP Interfaces**: Architect the `3D-MCP` server connections to unify interactions across Blender, Maya, and game engines via strictly typed JSON-RPC 2.0 payloads.
- [x] **Directive 19: Physical Fabrication Links**: Implement Fabstack/Mods via MCP for web-serial translation of 3D objects to physical CNC and 3D printing g-code.
- [x] **Directive 20: Visual API Graph Compilation**: Execute Wireflow AI to compile massive 150+ node generative workflows (combining diffusion, rigidbodies, and texture extraction) into a single asynchronous REST webhook.

## Phase 9: AI Infrastructure & Decentralized Compute
- [ ] **Directive 21: Autonomous DePIN Allocation**: Implement programmatic orchestration to dynamically lease spot instances across decentralized GPU grids (Nosana, Fluence, io.net).
- [ ] **Directive 22: Unmetered Aggregator Routing**: Route high-bandwidth multi-modal inference workloads through wholesale API aggregators (WaveSpeedAI, Puzl Cloud).
- [ ] **Directive 23: Zero-Trust P2P Overlays**: Auto-deploy Tailscale subnet routers alongside headless Docker containers to secure decentralized AI worker nodes over the public internet.

---
*Started execution of Phase 1:* **Hatchet Orchestration Migration**
