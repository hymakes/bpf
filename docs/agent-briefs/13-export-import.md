# Versioned export and replace-only import

## What to build

The user can export a single versioned JSON snapshot of all local data and import it back to restore their plan. Import validates shape and version, requires explicit confirmation, and replaces all local data. There is no merge, no migration, and no silent data loss.

## Acceptance criteria

- [ ] Export downloads one JSON file containing: schema version, export timestamp, profile values (ages, retirement inputs, inflation and its include toggle, ongoing-transfers toggle, withdrawal rate, withdrawal tax rate, emergency target), budget categories, Accounts, Transfers, Savings Goals, Priority Order, Costs node state, and `lastReviewAt`.
- [ ] Export excludes the account-type JSON config and all node positions.
- [ ] Import validates shape and schema version before touching local data.
- [ ] A malformed file or an unsupported version shows a clear error and changes nothing.
- [ ] A valid file requires explicit confirmation before it replaces all local data. Cancel changes nothing.
- [ ] Import is replace-only. No merge path is offered or implemented.
- [ ] A successful import updates the app and persists the imported snapshot.
- [ ] The load-error screen for a bad local snapshot offers export/import or reset, and reset requires confirmation.
- [ ] No migration logic is introduced.

## Implementation notes

- Put file shaping and parsing in `src/data/snapshotFile.ts`: `toExportFile(snapshot, now)` and `parseImportFile(text)`.
- Reuse the snapshot validator from ticket 1. Keep the exported shape identical to the persisted shape plus `exportedAt`, so a round trip is exact and versioning stays simple.
- Never include account-type config (it ships with the app) or ReactFlow positions (never persisted).
- Download via a Blob and an object URL; revoke it afterwards. Use a hidden file input for import.
- Use Neobrutalism `Button`, `Alert`, `Alert Dialog`, and `Card`. The confirmation must state that all local data will be replaced.
- The unsupported-version error must distinguish “this file is from a newer version” from “this file is malformed”.
- If the local snapshot failed to load, offer a raw backup of the stored string before reset, plus import and reset actions. Reset must be confirmed.
- Do not add migration hooks or version coercion.

## Test plan

- Export → parse → import round-trips deep-equal, excluding `exportedAt`.
- Export contains every listed field and excludes account types and positions.
- Invalid JSON, wrong shape, missing field, and unsupported version each fail without changing storage.
- Confirmation cancel leaves storage untouched; confirm replaces it.
- Import replaces rather than merges: a pre-existing Account absent from the file is gone.
- Successful import updates the UI and autosaves.
- Load-error reset requires confirmation.

## Out of scope

- Merge import.
- Schema migrations.
- Exporting account-type config or graph layout.
