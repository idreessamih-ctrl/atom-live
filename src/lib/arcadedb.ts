import neo4j, { Driver, Session } from 'neo4j-driver';

/**
 * ArcadeDB connection module.
 * ArcadeDB is fully compatible with the Neo4j Bolt protocol.
 */

const ARCADE_URI = process.env.STUDIO_ARCADEDB_URI || 'bolt://localhost:7687';
const ARCADE_USER = process.env.STUDIO_ARCADEDB_USER || 'root';
const ARCADE_PASSWORD = process.env.STUDIO_ARCADEDB_PASSWORD || 'playwithdata';

let driver: Driver | null = null;

export function getArcadeDriver(): Driver {
  if (!driver) {
    try {
      driver = neo4j.driver(ARCADE_URI, neo4j.auth.basic(ARCADE_USER, ARCADE_PASSWORD));
      console.log('[ArcadeDB/Neo4j] Driver initialized.');
    } catch (error: any) {
      console.warn(`[ArcadeDB/Neo4j] Failed to initialize driver: ${error.message}`);
      throw error;
    }
  }
  return driver;
}

export function closeArcadeDriver() {
  if (driver) {
    driver.close();
    driver = null;
  }
}

/**
 * Executes a Cypher query on ArcadeDB.
 */
export async function runCypher(query: string, params: Record<string, any> = {}): Promise<any[]> {
  const d = getArcadeDriver();
  const session: Session = d.session();
  try {
    const result = await session.run(query, params);
    return result.records.map(record => record.toObject());
  } catch(e) {
     console.error('[ArcadeDB/Neo4j] Cypher execution error:', e);
     throw e;
  } finally {
    await session.close();
  }
}
