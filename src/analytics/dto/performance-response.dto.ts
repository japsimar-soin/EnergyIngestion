/**
 * 24h performance summary for GET /v1/analytics/performance/:vehicleId
 */
export class PerformanceResponseDto {
	/** Total AC energy (kWh) from linked meter in the last 24h */
	totalAc!: number;
	/** Total DC energy (kWh) delivered to vehicle in the last 24h */
	totalDc!: number;
	/** totalDc / totalAc when totalAc > 0; null otherwise */
	efficiencyRatio!: number | null;
	/** Average battery temperature (°C) in the last 24h */
	avgBatteryTemp!: number | null;
}
