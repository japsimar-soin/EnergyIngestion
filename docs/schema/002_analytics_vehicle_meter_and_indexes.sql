-- =============================================================================
-- Analytics: vehicle–meter association + indexed paths for 24h performance
-- Run after 001 (energy_telemetry_schema.ddl). No full table scans.
-- =============================================================================

-- Vehicle → primary meter (e.g. home charger). One meter per vehicle for AC attribution.
CREATE TABLE IF NOT EXISTS vehicle_meter (
    vehicle_id UUID NOT NULL PRIMARY KEY REFERENCES vehicles(vehicle_id),
    meter_id   UUID NOT NULL REFERENCES meters(meter_id)
);

CREATE INDEX IF NOT EXISTS idx_vehicle_meter_meter_id ON vehicle_meter (meter_id);

-- Hot tables: entity-first indexes for analytics (vehicle_id/meter_id + time range).
-- Partition pruning (timestamp) + these indexes → Index Scan, no full scan.
CREATE INDEX IF NOT EXISTS idx_vehicle_telemetry_hot_vehicle_time
    ON vehicle_telemetry_hot (vehicle_id, timestamp);

CREATE INDEX IF NOT EXISTS idx_meter_telemetry_hot_meter_time
    ON meter_telemetry_hot (meter_id, timestamp);
