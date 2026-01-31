import { Module } from "@nestjs/common";
import { IngestController } from "./ingest.controller";
import { IngestService } from "./ingest.service";
import { MeterIngestionPath } from "./persistence/meter-ingestion.path";
import { VehicleIngestionPath } from "./persistence/vehicle-ingestion.path";
import { RepositoryModule } from "../repository/repository.module";

@Module({
	imports: [RepositoryModule],
	controllers: [IngestController],
	providers: [IngestService, MeterIngestionPath, VehicleIngestionPath],
})
export class IngestModule {}
