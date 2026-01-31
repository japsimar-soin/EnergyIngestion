import { Injectable } from "@nestjs/common";
import { MeterIngestDto } from "../dto/meter-ingest.dto";
import { MeterHotRepository } from "../../repository/meter/meter-hot.repository";

/**
 * Persistence path for Meter (AC) telemetry.
 * Hot path: UPSERT into meter_telemetry_hot.
 */
@Injectable()
export class MeterIngestionPath {
	constructor(private readonly meterHot: MeterHotRepository) {}

	async persist(dto: MeterIngestDto): Promise<void> {
		await this.meterHot.upsert(dto);
	}
}
