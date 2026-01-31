import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { IngestService } from "./ingest.service";

@Controller("v1/ingest")
export class IngestController {
	constructor(private readonly ingestService: IngestService) {}

	/**
	 * Ingest a single telemetry payload (Meter or Vehicle stream).
	 * - Detects stream type by payload shape (meterId vs vehicleId).
	 * - Validates against stream-specific schema.
	 * - Routes to the correct persistence path.
	 */
	@Post()
	@HttpCode(HttpStatus.ACCEPTED)
	async ingest(
		@Body() body: Record<string, unknown>,
	): Promise<{ accepted: true }> {
		return this.ingestService.ingest(body);
	}
}
