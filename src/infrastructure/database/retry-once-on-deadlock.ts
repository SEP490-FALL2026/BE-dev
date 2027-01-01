import { TransientDatabaseError } from './transaction-runner';

/** Retries a whole transaction command once when PostgreSQL chose it as a deadlock victim. */
export async function retryOnceOnDeadlock<T>(command: () => Promise<T>): Promise<T> {
  try {
    return await command();
  } catch (error) {
    if (!(error instanceof TransientDatabaseError) || error.sqlState !== '40P01') throw error;
  }
  return command();
}
