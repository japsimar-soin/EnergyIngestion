import { Injectable, Inject } from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { PG_POOL } from "./database.module";
import { VehicleIngestDto } from "../ingest/dto/vehicle-ingest.dto";

/**
 * Cold path: historical audit. Append-only INSERT into vehicle_telemetry_cold.
 * Schema: timestamp, vehicle_id, soc, kwh_delivered_dc, battery_temp. PK (timestamp, vehicle_id).
 */
@Injectable()
export class VehicleColdRepository {
	constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

	async insert(dto: VehicleIngestDto, client?: PoolClient): Promise<void> {
		const executor = client ?? this.pool;
		await executor.query(
			`INSERT INTO vehicle_telemetry_cold (timestamp, vehicle_id, soc, kwh_delivered_dc, battery_temp)
       VALUES ($1::timestamptz, $2::uuid, $3::numeric, $4::numeric, $5::numeric)`,
			[
				dto.timestamp,
				dto.vehicleId,
				dto.soc,
				dto.kwhDeliveredDc,
				dto.batteryTemp,
			],
		);
	}
}
