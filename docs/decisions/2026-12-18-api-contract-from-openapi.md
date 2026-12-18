# The web API contract is generated from the backend's OpenAPI spec

**Status:** Accepted 2026-12-18.

The owner view's `Api` types (`web/lib/api/types.ts`) are written by hand and live
responses are cast to them unchecked, so nothing catches a Java DTO drifting from its
TypeScript copy, and the demo fixtures are checked only against those same copies.
The backend will publish an OpenAPI spec generated from its controllers and DTOs; the
web types are generated from that spec, and a test checks the demo fixtures against it.
The spec, not the hand-written types, is the contract.

## Considered options

- **Zod schemas for every response:** catches drift at runtime, but leaves two schemas
  (Java and zod) to keep in step by hand, and still nothing checks the demo fixtures
  against Java.
- **Keep hand-written types:** the status quo that let the drift go unnoticed.

## Consequences

- Money crosses the wire as a decimal string, never a JSON number, so no figure passes
  through a binary float. `Amount = number | string | null` narrows to `string | null`.
- Enums are open on the client: an unknown value is shown as unknown rather than failing
  the whole response. This replaces the closed `z.enum` checks in Ask.
- Frontend and backend still release as a pair; the spec adds no `/v1/` versioning.
- Only the owner view (`web/`) moves to the generated types. The classic app
  (`frontend/`, under `/classic`) keeps its hand-written types until it is retired once
  the owner view is complete; endpoints only it uses go with it. The Java backend stays.
