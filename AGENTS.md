# NOVA Project Instructions

## Project and architecture

NOVA is a Windows 10/11 desktop assistant. The implemented desktop foundation uses Tauri 2, React 18, TypeScript, Vite 5, and Tailwind CSS 3. A separate Python/FastAPI backend is implemented with a `GET /health` endpoint. The current chat UI uses local placeholder replies; no AI provider or API key is configured.

The intended architecture is a modular monolith with a REST API. SQLite persistence and a modular AI provider architecture are planned, not implemented. Keep the backend separate from the Tauri shell while it remains useful, and avoid splitting it into services.

## Permanent constraints

- Preserve the existing architecture unless a demonstrated technical limitation requires a change.
- Prefer free and open-source solutions. Do not add paid services or API integrations without explicit approval.
- Never assume an AI provider or API key is configured. Do not hardcode secrets.
- Do not introduce microservices, Redis, Kafka, Kubernetes, or Docker.
- Add dependencies only when a clear technical need justifies them.
- Keep Tauri permissions narrow. Do not grant broad desktop, file, process, or screen access without a feature requirement and appropriate user controls.
- Require confirmation before sensitive or destructive actions when those capabilities are introduced.

## UI and product experience

- Preserve NOVA's existing visual identity and working behavior; avoid generic AI SaaS layouts and unnecessary redesigns.
- Keep the dark, semi-transparent desktop interface and its compact desktop-assistant character.
- Preserve the green user-message and blue-grey assistant-message distinction.
- Prioritize readable contrast, usable controls, and consistent styling. Keep content opaque when adjusting the translucent surface.

## Development workflow

- Understand the requested outcome and inspect only the relevant files before editing.
- For small, clear tasks, work directly. For complex tasks, inspect relevant context, make a focused plan, and execute it.
- Read related files together where practical. Do not repeat repository-wide audits when the needed context is already known.
- Implement the complete requested feature within scope. Fix root causes where evidence supports them.
- Reuse existing components and utilities. Avoid unrelated refactoring, speculative abstractions, and unnecessary files.
- Do not begin another development stage without a separate user request.
- Do not install dependencies, start application processes, or run builds/tests unless explicitly authorized. When verification is not authorized, give exact manual commands instead.
- Never claim an unexecuted build or test passed.

## Code quality and safety

- Maintain type safety and clear separation of responsibilities; handle errors explicitly.
- Add or update focused tests when appropriate and within the requested scope.
- Preserve existing working behavior. Do not silently remove features or overwrite user changes.
- Never use destructive Git commands or reset existing work.
- Do not commit, push, or deploy without explicit approval.

## Definition of done

For each implementation task, report concisely and factually:

1. What was implemented.
2. Which files changed.
3. Which checks were actually performed.
4. What remains unverified or blocked.
5. The next relevant manual verification step, if needed.
