import { Module } from "@nestjs/common";
import { AnalyticsController } from "./analytics.controller";
import { PerformanceService } from "./performance.service";
import { PerformanceRepository } from "./performance.repository";
import { RepositoryModule } from "../repository/repository.module";

@Module({
	imports: [RepositoryModule],
	controllers: [AnalyticsController],
	providers: [PerformanceService, PerformanceRepository],
})
export class AnalyticsModule {}
