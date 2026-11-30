import { SCHEMA_VERSION } from '@/domain/constants'
import { validateSnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'
import {
  isRecord,
  type ValidationIssue,
} from '@/domain/validation'

export const STORAGE_KEY = 'bppf'

export type SnapshotLoadError =
  | { type: 'malformed'; message: string; issues?: ValidationIssue[] }
  | { type: 'unsupported-version'; message: string; foundVersion: unknown }

export type SnapshotLoadResult =
  | { status: 'ok'; snapshot: Snapshot }
  | { status: 'empty' }
  | { status: 'error'; error: SnapshotLoadError }

export class SnapshotSaveError extends Error {
  readonly issues: ValidationIssue[]

  constructor(issues: ValidationIssue[]) {
    super('Cannot save an invalid snapshot')
    this.name = 'SnapshotSaveError'
    this.issues = issues
  }
}

function malformed(
  message: string,
  issues?: ValidationIssue[],
): SnapshotLoadResult {
  return {
    status: 'error',
    error: issues ? { type: 'malformed', message, issues } : { type: 'malformed', message },
  }
}

export function loadSnapshot(
  storage: Storage = window.localStorage,
): SnapshotLoadResult {
  let raw: string | null

  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return malformed(
      'Local storage is not available in this browser, so the saved plan could not be read.',
    )
  }

  if (raw === null) {
    return { status: 'empty' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return malformed('The saved snapshot is not valid JSON.')
  }

  if (!isRecord(parsed) || typeof parsed.schemaVersion !== 'number') {
    return malformed(
      'The saved snapshot must be an object with a numeric schemaVersion.',
    )
  }

  if (parsed.schemaVersion !== SCHEMA_VERSION) {
    return {
      status: 'error',
      error: {
        type: 'unsupported-version',
        message: `This snapshot uses schema version ${parsed.schemaVersion}; this app supports version ${SCHEMA_VERSION}.`,
        foundVersion: parsed.schemaVersion,
      },
    }
  }

  const validation = validateSnapshot(parsed)
  if (!validation.ok) {
    return malformed(
      'The saved snapshot does not match the expected shape.',
      validation.issues,
    )
  }

  return { status: 'ok', snapshot: parsed as unknown as Snapshot }
}

export function saveSnapshot(
  snapshot: Snapshot,
  storage: Storage = window.localStorage,
): void {
  const validation = validateSnapshot(snapshot)
  if (!validation.ok) {
    throw new SnapshotSaveError(validation.issues)
  }

  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
}

export function clearSnapshot(storage: Storage = window.localStorage): void {
  storage.removeItem(STORAGE_KEY)
}
