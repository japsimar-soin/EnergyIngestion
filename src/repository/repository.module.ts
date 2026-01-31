import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database.module";
import { MeterHotRepository } from "./meter/meter-hot.repository";
import { MeterColdRepository } from "./meter/meter-cold.repository";
import { VehicleHotRepository } from "./vehicle/vehicle-hot.repository";
import { VehicleColdRepository } from "./vehicle/vehicle-cold.repository";

@Module({
	imports: [DatabaseModule],
	providers: [
		MeterHotRepository,
		MeterColdRepository,
		VehicleHotRepository,
		VehicleColdRepository,
	],
	exports: [
		MeterHotRepository,
		MeterColdRepository,
		VehicleHotRepository,
		VehicleColdRepository,
	],
})
export class RepositoryModule {}
