import * as fs from 'fs';
import * as path from 'path';

export interface ArchitectureContract {
  services: string[];
  entities: string[];
  routes: string[];
  pages: string[];
  databases: string[];
  middleware: string[];
}

export function extractContract(phase3Output: string, idea: string): ArchitectureContract {
  const contract: ArchitectureContract = {
    services: [],
    entities: [],
    routes: [],
    pages: [],
    databases: [],
    middleware: [],
  };

  // Extract microservices from Phase 3 output
  const serviceMatch = phase3Output.match(/microservices?[:\s]+([\s\S]*?)(?:\n\n|\n###|$)/i);
  if (serviceMatch) {
    const lines = serviceMatch[1].split('\n');
    for (const line of lines) {
      const m = line.match(/[-*]\s+(\w[\w-]*\s*(?:service|Service|API|api))/);
      if (m) contract.services.push(m[1].trim());
    }
  }

  // Extract database tables/entities
  const entityMatch = phase3Output.match(/(?:entities?|models?|tables?)[:\s]+([\s\S]*?)(?:\n\n|\n###|$)/i);
  if (entityMatch) {
    const lines = entityMatch[1].split('\n');
    for (const line of lines) {
      const m = line.match(/[-*]\s+(\w+)/);
      if (m) contract.entities.push(m[1]);
    }
  }

  // Extract API routes
  const routeMatches = phase3Output.matchAll(/(?:GET|POST|PUT|DELETE|PATCH)\s+(\/[^\s,)]+)/gi);
  for (const m of routeMatches) {
    contract.routes.push(m[1]);
  }

  // Extract frontend pages
  const pageMatches = phase3Output.matchAll(/(?:page|route|view)[:\s]+\/(\w[\w/-]*)/gi);
  for (const m of pageMatches) {
    contract.pages.push(m[1]);
  }

  return contract;
}

export function validateContract(
  projectDir: string,
  contract: ArchitectureContract
): { coverage: number; missing: string[]; log: string[] } {
  const log: string[] = [];
  const missing: string[] = [];

  // Validate services exist as directories
  for (const svc of contract.services) {
    const kebab = svc.toLowerCase().replace(/\s+/g, '-');
    const found = fs.existsSync(path.join(projectDir, 'src', kebab)) ||
                  fs.existsSync(path.join(projectDir, 'src', 'services', kebab));
    if (!found) missing.push('Service: ' + svc);
  }

  // Validate entities have type files
  for (const entity of contract.entities) {
    const found = fs.existsSync(path.join(projectDir, 'src', 'types', entity + '.ts')) ||
                  fs.existsSync(path.join(projectDir, 'src', 'domain', 'types', entity + '.ts')) ||
                  fs.existsSync(path.join(projectDir, 'src', 'models', entity + '.ts'));
    if (!found) missing.push('Entity type: ' + entity);
  }

  const total = contract.services.length + contract.entities.length + contract.routes.length;
  const covered = total - missing.length;
  const coverage = total > 0 ? Math.round((covered / total) * 100) : 100;

  log.push('Contract validation: ' + covered + '/' + total + ' items found (' + coverage + '%)');
  if (missing.length > 0) {
    log.push('Missing ' + missing.length + ' items: ' + missing.slice(0, 10).join(', ') +
             (missing.length > 10 ? '...' : ''));
  }

  return { coverage, missing, log };
}
