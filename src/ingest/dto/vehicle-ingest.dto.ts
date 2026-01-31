import { IsUUID, IsNumber, Min, Max, IsISO8601 } from "class-validator";
import { Type } from "class-transformer";

/**
 * Ingest DTO for Vehicle (DC + SoC) telemetry stream.
 * Matches schema: vehicle_telemetry_hot (vehicle_id, soc, kwh_delivered_dc, battery_temp, timestamp).
 */
export class VehicleIngestDto {
	@IsUUID("4", { message: "vehicleId must be a valid UUID v4" })
	vehicleId!: string;

	@IsNumber()
	@Min(0, { message: "soc must be between 0 and 100" })
	@Max(100, { message: "soc must be between 0 and 100" })
	@Type(() => Number)
	soc!: number;

	@IsNumber()
	@Min(0, { message: "kwhDeliveredDc must be non-negative" })
	@Max(999999.9999)
	@Type(() => Number)
	kwhDeliveredDc!: number;

	@IsNumber()
	@Min(-50, { message: "batteryTemp must be in a reasonable range" })
	@Max(100)
	@Type(() => Number)
	batteryTemp!: number;

	@IsISO8601(
		{ strict: true },
		{ message: "timestamp must be a valid ISO 8601 datetime" },
	)
	timestamp!: string;
}
