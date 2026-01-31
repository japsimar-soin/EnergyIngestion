import { Injectable, Inject } from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { PG_POOL } from "./database.constants";

/**
 * Runs a callback inside a PostgreSQL transaction.
 * BEGIN → callback(client) → COMMIT on success, ROLLBACK on error; client is always released.
 */
@Injectable()
export class TransactionRunner {
	constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

	async runInTransaction<T>(
		fn: (client: PoolClient) => Promise<T>,
	): Promise<T> {
		const client = await this.pool.connect();
		try {
			await client.query("BEGIN");
			const result = await fn(client);
			await client.query("COMMIT");
			return result;
		} catch (e) {
			await client.query("ROLLBACK");
			throw e;
		} finally {
			client.release();
		}
	}
}
