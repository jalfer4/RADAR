import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      results.push(full);
    }
  }
  return results;
}

describe('Arquitectura Monolito Modular — Aislamiento entre Módulos', () => {
  it('ningún módulo dentro de src/Modules/<A> importa directamente otro módulo src/Modules/<B>', () => {
    const modulesRoot = path.resolve(process.cwd(), 'src', 'Modules');
    const moduleDirs = fs
      .readdirSync(modulesRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    const violations: string[] = [];

    for (const modName of moduleDirs) {
      const modPath = path.join(modulesRoot, modName);
      const files = walkTsFiles(modPath);

      for (const file of files) {
        const content = fs.readFileSync(file, 'utf8');
        const importMatches = content.matchAll(/from\s+['"]([^'"]+)['"]/g);
        for (const match of importMatches) {
          const spec = match[1];
          if (!spec.startsWith('.')) continue;
          const resolved = path.resolve(path.dirname(file), spec);
          const relFromModules = path.relative(modulesRoot, resolved);
          if (!relFromModules.startsWith('..')) {
            const targetModule = relFromModules.split(path.sep)[0];
            if (targetModule && targetModule !== modName) {
              violations.push(
                `${path.relative(modulesRoot, file)} importa ilegalmente a módulo '${targetModule}' (${spec})`,
              );
            }
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
