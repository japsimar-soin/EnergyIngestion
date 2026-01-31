import { IsUUID, IsNumber, Min, Max, IsISO8601 } from "class-validator";
import { Type } from "class-transformer";

/**
 * Ingest DTO for Meter (AC) telemetry stream.
 * Matches schema: meter_telemetry_hot (meter_id, kwh_consumed_ac, voltage, timestamp).
 */
export class MeterIngestDto {
	@IsUUID("4", { message: "meterId must be a valid UUID v4" })
	meterId!: string;

	@IsNumber()
	@Min(0, { message: "kwhConsumedAc must be non-negative" })
	@Max(999999.9999)
	@Type(() => Number)
	kwhConsumedAc!: number;

	@IsNumber()
	@Min(0, { message: "voltage must be non-negative" })
	@Max(99999.99)
	@Type(() => Number)
	voltage!: number;

	@IsISO8601(
		{ strict: true },
		{ message: "timestamp must be a valid ISO 8601 datetime" },
	)
	timestamp!: string;
}
