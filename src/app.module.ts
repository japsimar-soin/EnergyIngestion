import { Module } from "@nestjs/common";
import { IngestModule } from "./ingest/ingest.module";
import { RepositoryModule } from "./repository/repository.module";
import { AnalyticsModule } from "./analytics/analytics.module";

@Module({
	imports: [RepositoryModule, IngestModule, AnalyticsModule],
})
export class AppModule {}
