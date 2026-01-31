import { Injectable, Inject } from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { PG_POOL } from "./database.module";
import { VehicleIngestDto } from "../ingest/dto/vehicle-ingest.dto";

/**
 * Hot path: current status. Atomic UPSERT into vehicle_telemetry_hot.
 * Schema: timestamp, vehicle_id, soc, kwh_delivered_dc, battery_temp. PK (timestamp, vehicle_id).
 */
@Injectable()
export class VehicleHotRepository {
	constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

	async upsert(dto: VehicleIngestDto, client?: PoolClient): Promise<void> {
		const executor = client ?? this.pool;
		await executor.query(
			`INSERT INTO vehicle_telemetry_hot (timestamp, vehicle_id, soc, kwh_delivered_dc, battery_temp)
       VALUES ($1::timestamptz, $2::uuid, $3::numeric, $4::numeric, $5::numeric)
       ON CONFLICT (timestamp, vehicle_id)
       DO UPDATE SET
         soc = EXCLUDED.soc,
         kwh_delivered_dc = EXCLUDED.kwh_delivered_dc,
         battery_temp = EXCLUDED.battery_temp`,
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
