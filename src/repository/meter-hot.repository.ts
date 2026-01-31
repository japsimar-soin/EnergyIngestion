import { Injectable, Inject } from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { PG_POOL } from "./database.module";
import { MeterIngestDto } from "../ingest/dto/meter-ingest.dto";

/**
 * Hot path: current status. Atomic UPSERT into meter_telemetry_hot.
 * Schema: timestamp, meter_id, kwh_consumed_ac, voltage. PK (timestamp, meter_id).
 */
@Injectable()
export class MeterHotRepository {
	constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

	async upsert(dto: MeterIngestDto, client?: PoolClient): Promise<void> {
		const executor = client ?? this.pool;
		await executor.query(
			`INSERT INTO meter_telemetry_hot (timestamp, meter_id, kwh_consumed_ac, voltage)
       VALUES ($1::timestamptz, $2::uuid, $3::numeric, $4::numeric)
       ON CONFLICT (timestamp, meter_id)
       DO UPDATE SET kwh_consumed_ac = EXCLUDED.kwh_consumed_ac, voltage = EXCLUDED.voltage`,
			[dto.timestamp, dto.meterId, dto.kwhConsumedAc, dto.voltage],
		);
	}
}
