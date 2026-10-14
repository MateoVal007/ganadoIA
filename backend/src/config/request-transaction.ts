import { AsyncLocalStorage } from 'node:async_hooks';
import type { PoolConnection } from 'mysql2/promise';

export const requestTransaction = new AsyncLocalStorage<PoolConnection>();
export const transactionLocks = new AsyncLocalStorage<Set<string>>();

/** Las transacciones internas pertenecen a la transacción exterior de la petición. */
export function transactionConnection(connection: PoolConnection): PoolConnection {
  return new Proxy(connection, {
    get(target, property) {
      if (property === 'beginTransaction' || property === 'commit' || property === 'rollback')
        return async () => undefined;
      if (property === 'release') return () => undefined;
      const value = Reflect.get(target, property);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}
