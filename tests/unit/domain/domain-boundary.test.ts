// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DOMAIN_DIR = join(process.cwd(), 'src/domain')

const FORBIDDEN_IMPORTS = [
  /from\s+['"]react['"]/,
  /from\s+['"]react-dom(?:\/[^'"]*)?['"]/,
  /from\s+['"]reactflow['"]/,
  /from\s+['"]@xyflow\/[^'"]*['"]/,
  /from\s+['"]@\/components\/[^'"]*['"]/,
  /import\(\s*['"]react['"]\s*\)/,
  /import\(\s*['"]react-dom(?:\/[^'"]*)?['"]\s*\)/,
]

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      return sourceFiles(path)
    }
    return /\.(ts|tsx|js|jsx)$/.test(entry.name) ? [path] : []
  })
}

describe('domain purity', () => {
  it('keeps React and ReactFlow out of src/domain', () => {
    const offenders = sourceFiles(DOMAIN_DIR).flatMap((file) => {
      const source = readFileSync(file, 'utf8')
      return FORBIDDEN_IMPORTS.filter((pattern) => pattern.test(source)).map(
        (pattern) => `${file} matches ${pattern}`,
      )
    })

    expect(offenders).toEqual([])
  })
})
