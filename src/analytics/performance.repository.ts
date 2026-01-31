import { Injectable, Inject } from "@nestjs/common";
import { Pool } from "pg";
import { PG_POOL } from "../repository/database.module";
import { PERFORMANCE_24H_QUERY, Performance24hRow } from "./performance.query";

@Injectable()
export class PerformanceRepository {
	constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

	/**
	 * Returns 24h aggregates for the given vehicle.
	 * Uses partition pruning (timestamp range) and indexed lookups (vehicle_id, meter_id).
	 * Run EXPLAIN (ANALYZE, BUFFERS) on PERFORMANCE_24H_QUERY to verify no full scans.
	 */
	async get24hPerformance(
		vehicleId: string,
		windowStart: Date,
		windowEnd: Date,
	): Promise<Performance24hRow> {
		const result = await this.pool.query<Performance24hRow>(
			PERFORMANCE_24H_QUERY,
			[vehicleId, windowStart.toISOString(), windowEnd.toISOString()],
		);
		const row = result.rows[0];
		if (!row) {
			return {
				total_ac: "0",
				total_dc: "0",
				avg_battery_temp: null,
			};
		}
		return row;
	}
}
