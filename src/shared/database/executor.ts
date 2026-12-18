import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

export interface Executor {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[],
  ): Promise<QueryResult<R>>;
}

export function toExecutor(source: Pool | PoolClient): Executor {
  return {
    query: (text, values) => source.query(text, values as unknown[] | undefined),
  };
}
