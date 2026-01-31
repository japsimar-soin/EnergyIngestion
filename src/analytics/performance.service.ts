import { Injectable } from "@nestjs/common";
import { PerformanceRepository } from "./performance.repository";
import { PerformanceResponseDto } from "./dto/performance-response.dto";

@Injectable()
export class PerformanceService {
	constructor(private readonly performanceRepo: PerformanceRepository) {}

	/**
	 * 24h summary: total AC, total DC, efficiency ratio, avg battery temp.
	 * All from indexed paths (vehicle_id + timestamp range; meter_id + timestamp range).
	 */
	async get24hPerformance(vehicleId: string): Promise<PerformanceResponseDto> {
		const windowEnd = new Date();
		const windowStart = new Date(windowEnd.getTime() - 24 * 60 * 60 * 1000);

		const row = await this.performanceRepo.get24hPerformance(
			vehicleId,
			windowStart,
			windowEnd,
		);

		const totalAc = Number(row.total_ac);
		const totalDc = Number(row.total_dc);
		const avgBatteryTemp = row.avg_battery_temp
			? Number(row.avg_battery_temp)
			: null;

		const efficiencyRatio = totalAc > 0 ? totalDc / totalAc : null;

		return {
			totalAc,
			totalDc,
			efficiencyRatio,
			avgBatteryTemp,
		};
	}
}
