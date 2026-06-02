# Fix the Pipeline Prompts — No More Broken Code

Hey AGY. The pipeline works. 13 phases run end-to-end. Projects get pushed to GitHub. That's the good part.

The bad part: every project it generates has 25+ TypeScript errors. Doesn't compile. Here's exactly what's wrong.

## The Three Problems

### 1. Duplicate Architecture — Two competing codebases in one project
The LLM generates BOTH:
- `User.ts` AND `user.entity.ts` — different code, different style, different database imports
- `UserRepository.ts` AND `user.repository.ts` — one uses raw pg, one uses an ORM
- Same for Task, Comment, Tag, Project

The codebase fights itself. Two architectures in one project. Pick ONE pattern and enforce it.

### 2. Missing Files — Imports reference files that don't exist
- `routes/index.ts` imports `auth.routes.js`, `task.routes.js`, `user.routes.js`, `comment.routes.js` — NONE of these exist
- `middleware/auth.ts` imports from `../errors/AppError.js` — doesn't exist

The LLM assumes files it never generates.

### 3. Wrong Error API — Static methods on a class
Repositories call `AppError.notFound()`, `AppError.forbidden()`, `AppError.conflict()` — but AppError is a class extending Error, not a namespace. These static methods don't exist. 17 errors from this alone.

## What You Need To Fix

The root cause is in the **Phase 6 Prepare Prompt** inside the n8n workflow. The system prompt isn't strict enough.

Open the n8n workflow `workflows/atom-13-phase-pipeline.json`. Look for the Phase 6 Prepare Prompt Code node. The prompts going to DeepSeek don't enforce:

1. **ONE architecture only** — Never generate both entity.ts AND .entity.ts patterns. Pick one. Be explicit: "use class-based entities with TypeORM decorators" OR "use functional modules with raw pg queries." Not both.

2. **Generate ALL referenced files** — Scan every import statement in every generated file. If file A imports from `./B`, file B MUST be generated. Add a post-generation scan pass.

3. **Use correct Error API** — If generating an Express app, show the ACTUAL AppError class definition first, then reference only methods that exist on it. No static methods unless the class actually has them.

4. **Compile check before push** — After generating all files, run `npx tsc --noEmit` in the project directory. If it fails, fix the errors and regenerate. Do not push broken code.

## PROOF REQUIRED

After you edit the workflow:

```bash
grep -c "architecture\|entity pattern\|generate ALL\|post-generation scan\|tsc --noEmit\|AppError" workflows/atom-13-phase-pipeline.json
```
Show me the count. Should be 3+ matches.

Then:
```bash
git add -A && git commit -m "M26: fix Phase 6 prompts — enforce single architecture, missing file scan, error API, compile gate" && git push origin master
```

Then trigger the pipeline and show me the result:
```bash
curl -s -X POST http://109.199.106.147:5678/webhook/atom-pipeline -H "Content-Type: application/json" -d '{"idea":"Build a simple REST API for a bookmark manager with Express, TypeScript, PostgreSQL. Features: CRUD bookmarks, tagging, search.","apiKey":"sk-test"}'
```

## RULES
- Edit ONLY `workflows/atom-13-phase-pipeline.json`
- Do NOT touch any other file
- Do NOT remove existing phase prompts — enhance them
- Use vibe coding — conversational, direct
- Show proof at every step
