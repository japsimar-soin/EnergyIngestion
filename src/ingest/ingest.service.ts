import {
	BadRequestException,
	Injectable,
	UnprocessableEntityException,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { MeterIngestDto } from "./dto/meter-ingest.dto";
import { VehicleIngestDto } from "./dto/vehicle-ingest.dto";
import { StreamType } from "./stream-type.enum";
import { MeterIngestionPath } from "./persistence/meter-ingestion.path";
import { VehicleIngestionPath } from "./persistence/vehicle-ingestion.path";

@Injectable()
export class IngestService {
	constructor(
		private readonly meterPath: MeterIngestionPath,
		private readonly vehiclePath: VehicleIngestionPath,
	) {}

	/**
	 * Detect stream type from raw payload shape.
	 * - meterId only -> Meter
	 * - vehicleId only -> Vehicle
	 * - both or neither -> ambiguous (400)
	 */
	detectStreamType(body: Record<string, unknown>): StreamType {
		const hasMeterId =
			body != null && "meterId" in body && body.meterId != null;
		const hasVehicleId =
			body != null && "vehicleId" in body && body.vehicleId != null;

		if (hasMeterId && !hasVehicleId) return StreamType.Meter;
		if (hasVehicleId && !hasMeterId) return StreamType.Vehicle;
		throw new BadRequestException(
			"Payload must contain exactly one of meterId (meter stream) or vehicleId (vehicle stream)",
		);
	}

	/**
	 * Validate raw body against the appropriate DTO and return typed DTO.
	 */
	async validatePayload(
		body: Record<string, unknown>,
		streamType: StreamType,
	): Promise<MeterIngestDto | VehicleIngestDto> {
		if (streamType === StreamType.Meter) {
			const dto = plainToInstance(MeterIngestDto, body, {
				enableImplicitConversion: true,
			});
			const errors = await validate(dto, { whitelist: true });
			if (errors.length > 0) {
				throw new UnprocessableEntityException({
					message: "Meter payload validation failed",
					errors: errors.map((e) => ({
						property: e.property,
						constraints: e.constraints,
					})),
				});
			}
			return dto;
		}

		const dto = plainToInstance(VehicleIngestDto, body, {
			enableImplicitConversion: true,
		});
		const errors = await validate(dto, { whitelist: true });
		if (errors.length > 0) {
			throw new UnprocessableEntityException({
				message: "Vehicle payload validation failed",
				errors: errors.map((e) => ({
					property: e.property,
					constraints: e.constraints,
				})),
			});
		}
		return dto;
	}

	/**
	 * Ingest a single telemetry payload: detect stream, validate, route to persistence.
	 */
	async ingest(body: Record<string, unknown>): Promise<{ accepted: true }> {
		const streamType = this.detectStreamType(body);
		const dto = await this.validatePayload(body, streamType);

		if (streamType === StreamType.Meter) {
			await this.meterPath.persist(dto as MeterIngestDto);
		} else {
			await this.vehiclePath.persist(dto as VehicleIngestDto);
		}

		return { accepted: true };
	}
}
