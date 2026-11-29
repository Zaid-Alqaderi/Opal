export type DbDriver = "postgres" | "sqlite";

export interface ExecuteResult {
  rowCount: number;
  insertId?: number;
}

export interface DbExecutor {
  readonly driver: DbDriver;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<ExecuteResult>;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
}
