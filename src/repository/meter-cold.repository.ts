import { Injectable, Inject } from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { PG_POOL } from "./database.module";
import { MeterIngestDto } from "../ingest/dto/meter-ingest.dto";

/**
 * Cold path: historical audit. Append-only INSERT into meter_telemetry_cold.
 * Schema: timestamp, meter_id, kwh_consumed_ac, voltage. PK (timestamp, meter_id).
 */
@Injectable()
export class MeterColdRepository {
	constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

	async insert(dto: MeterIngestDto, client?: PoolClient): Promise<void> {
		const executor = client ?? this.pool;
		await executor.query(
			`INSERT INTO meter_telemetry_cold (timestamp, meter_id, kwh_consumed_ac, voltage)
       VALUES ($1::timestamptz, $2::uuid, $3::numeric, $4::numeric)`,
			[dto.timestamp, dto.meterId, dto.kwhConsumedAc, dto.voltage],
		);
	}
}
