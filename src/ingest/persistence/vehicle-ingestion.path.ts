import { Injectable } from "@nestjs/common";
import { VehicleIngestDto } from "../dto/vehicle-ingest.dto";
import { VehicleHotRepository } from "../../repository/vehicle/vehicle-hot.repository";

/**
 * Persistence path for Vehicle (DC + SoC) telemetry.
 * Hot path: UPSERT into vehicle_telemetry_hot.
 */
@Injectable()
export class VehicleIngestionPath {
	constructor(private readonly vehicleHot: VehicleHotRepository) {}

	async persist(dto: VehicleIngestDto): Promise<void> {
		await this.vehicleHot.upsert(dto);
	}
}
