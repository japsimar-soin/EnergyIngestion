import { Controller, Get, Param, ParseUUIDPipe } from "@nestjs/common";
import { PerformanceService } from "./performance.service";
import { PerformanceResponseDto } from "./dto/performance-response.dto";

@Controller("v1/analytics")
export class AnalyticsController {
	constructor(private readonly performanceService: PerformanceService) {}

	/**
	 * 24h performance summary for a vehicle.
	 * Uses indexed paths only (partition pruning + entity_id + timestamp).
	 * Response: totalAc, totalDc, efficiencyRatio, avgBatteryTemp.
	 */
	@Get("performance/:vehicleId")
	getPerformance(
		@Param("vehicleId", ParseUUIDPipe) vehicleId: string,
	): Promise<PerformanceResponseDto> {
		return this.performanceService.get24hPerformance(vehicleId);
	}
}
