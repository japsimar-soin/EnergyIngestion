-- =============================================================================
-- Energy Telemetry Schema — Hot / Cold, Partitioned, Insert-Optimized
-- Assumes: 14.4M rows/day; PostgreSQL 11+; no full scans on cold
--
-- 1. HOT TABLES: meter_telemetry_hot, vehicle_telemetry_hot
--    - Partitioned by RANGE (timestamp), daily partitions
--    - PK (timestamp, entity_id) only → one index, append-friendly
--    - No FK; no extra indexes
--
-- 2. COLD TABLES: meter_telemetry_cold, vehicle_telemetry_cold
--    - Partitioned by RANGE (timestamp), monthly partitions
--    - PK (timestamp, entity_id) + index (entity_id, timestamp) for analytics
--    - Optional FK to meters/vehicles
--
-- 3. PARTITIONING: Hot = day; Cold = month (create/attach via job)
--
-- 4. KEYS: Dimension tables meters(meter_id), vehicles(vehicle_id);
--    Telemetry PK (timestamp, entity_id); no cross-stream FK
--
-- 5. TABLESPACES (optional): CREATE TABLESPACE hot_ts LOCATION '/fast';
--    CREATE TABLESPACE cold_ts LOCATION '/cheap';
--    Then add TABLESPACE hot_ts / cold_ts to partition definitions
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. DIMENSION TABLES (optional FKs; omit on hot tables for max insert rate)
-- -----------------------------------------------------------------------------

CREATE TABLE meters (
    meter_id   UUID PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE vehicles (
    vehicle_id UUID PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- -----------------------------------------------------------------------------
-- 2. HOT TABLES — Recent data only (e.g. last 7–30 days)
--    Partitioned by day; no FK to keep inserts fast
-- -----------------------------------------------------------------------------

-- Meter stream (AC)
CREATE TABLE meter_telemetry_hot (
    timestamp       TIMESTAMPTZ NOT NULL,
    meter_id        UUID        NOT NULL,
    kwh_consumed_ac NUMERIC(12, 4) NOT NULL,
    voltage         NUMERIC(8, 2)  NOT NULL,
    PRIMARY KEY (timestamp, meter_id)
) PARTITION BY RANGE (timestamp);

-- Vehicle stream (DC + SoC)
CREATE TABLE vehicle_telemetry_hot (
    timestamp       TIMESTAMPTZ NOT NULL,
    vehicle_id      UUID        NOT NULL,
    soc             NUMERIC(5, 2)  NOT NULL,
    kwh_delivered_dc NUMERIC(12, 4) NOT NULL,
    battery_temp    NUMERIC(5, 2)   NOT NULL,
    PRIMARY KEY (timestamp, vehicle_id)
) PARTITION BY RANGE (timestamp);

-- Example hot partitions (day-based); create via job for rolling windows
-- Meter hot
CREATE TABLE meter_telemetry_hot_2025_01_27 PARTITION OF meter_telemetry_hot
    FOR VALUES FROM ('2025-01-27') TO ('2025-01-28');
CREATE TABLE meter_telemetry_hot_2025_01_28 PARTITION OF meter_telemetry_hot
    FOR VALUES FROM ('2025-01-28') TO ('2025-01-29');
CREATE TABLE meter_telemetry_hot_2025_01_29 PARTITION OF meter_telemetry_hot
    FOR VALUES FROM ('2025-01-29') TO ('2025-01-30');
CREATE TABLE meter_telemetry_hot_2025_01_30 PARTITION OF meter_telemetry_hot
    FOR VALUES FROM ('2025-01-30') TO ('2025-01-31');
CREATE TABLE meter_telemetry_hot_2025_01_31 PARTITION OF meter_telemetry_hot
    FOR VALUES FROM ('2025-01-31') TO ('2025-02-01');

-- Vehicle hot
CREATE TABLE vehicle_telemetry_hot_2025_01_27 PARTITION OF vehicle_telemetry_hot
    FOR VALUES FROM ('2025-01-27') TO ('2025-01-28');
CREATE TABLE vehicle_telemetry_hot_2025_01_28 PARTITION OF vehicle_telemetry_hot
    FOR VALUES FROM ('2025-01-28') TO ('2025-01-29');
CREATE TABLE vehicle_telemetry_hot_2025_01_29 PARTITION OF vehicle_telemetry_hot
    FOR VALUES FROM ('2025-01-29') TO ('2025-01-30');
CREATE TABLE vehicle_telemetry_hot_2025_01_30 PARTITION OF vehicle_telemetry_hot
    FOR VALUES FROM ('2025-01-30') TO ('2025-01-31');
CREATE TABLE vehicle_telemetry_hot_2025_01_31 PARTITION OF vehicle_telemetry_hot
    FOR VALUES FROM ('2025-01-31') TO ('2025-02-01');

-- -----------------------------------------------------------------------------
-- 3. COLD TABLES — Historical data; partitioned by month
--    Same logical schema; optional FK to dimensions
-- -----------------------------------------------------------------------------

CREATE TABLE meter_telemetry_cold (
    timestamp       TIMESTAMPTZ NOT NULL,
    meter_id        UUID        NOT NULL,
    kwh_consumed_ac NUMERIC(12, 4) NOT NULL,
    voltage         NUMERIC(8, 2)  NOT NULL,
    PRIMARY KEY (timestamp, meter_id)
    -- Optional: FOREIGN KEY (meter_id) REFERENCES meters(meter_id)
) PARTITION BY RANGE (timestamp);

CREATE TABLE vehicle_telemetry_cold (
    timestamp        TIMESTAMPTZ NOT NULL,
    vehicle_id       UUID        NOT NULL,
    soc              NUMERIC(5, 2)  NOT NULL,
    kwh_delivered_dc NUMERIC(12, 4) NOT NULL,
    battery_temp     NUMERIC(5, 2)  NOT NULL,
    PRIMARY KEY (timestamp, vehicle_id)
    -- Optional: FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id)
) PARTITION BY RANGE (timestamp);

-- Example cold partitions (month-based)
CREATE TABLE meter_telemetry_cold_2025_01 PARTITION OF meter_telemetry_cold
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE meter_telemetry_cold_2024_12 PARTITION OF meter_telemetry_cold
    FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');

CREATE TABLE vehicle_telemetry_cold_2025_01 PARTITION OF vehicle_telemetry_cold
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE vehicle_telemetry_cold_2024_12 PARTITION OF vehicle_telemetry_cold
    FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');

-- -----------------------------------------------------------------------------
-- 4. INDEXING STRATEGY
-- -----------------------------------------------------------------------------
-- Hot: PK only (timestamp, entity_id) = one index per table.
--      Insert order matches key order; minimal index maintenance.
-- Cold: PK + analytics index (entity_id, timestamp) for entity-first range
--       queries without scanning entire partition.
-- -----------------------------------------------------------------------------

-- Hot: no extra indexes (PK is (timestamp, entity_id)); partition pruning + PK
--      suffices for time-bounded and entity-in-range queries.

-- Cold: secondary index for "entity X in time range" (avoids full partition scan)
CREATE INDEX idx_meter_cold_entity_time
    ON meter_telemetry_cold (meter_id, timestamp);

CREATE INDEX idx_vehicle_cold_entity_time
    ON vehicle_telemetry_cold (vehicle_id, timestamp);

-- Note: Indexes on partitioned parent (PG 11+) are created on each partition.
-- Cold indexes above are on parent; create per-partition if using PG 10 or
-- if you attach partitions dynamically and need indexes on existing partitions.

-- -----------------------------------------------------------------------------
-- 5. PARTITION MAINTENANCE (reference only; run via scheduler)
-- -----------------------------------------------------------------------------
-- Hot: create next day partition in advance; drop/detach oldest when moving to cold.
-- Cold: create next month partition in advance; attach new partition when
--      tiering job moves data from hot.
-- Example attach (after bulk insert into cold partition):
--   CREATE TABLE meter_telemetry_cold_2025_02 PARTITION OF meter_telemetry_cold
--       FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
-- Then INSERT INTO meter_telemetry_cold SELECT ... FROM meter_telemetry_hot_2025_01_27;
-- Then DROP TABLE meter_telemetry_hot_2025_01_27;
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- 6. CONSTRAINTS & NOTES
-- -----------------------------------------------------------------------------
-- - All analytics queries MUST include a time range (for partition pruning).
-- - Cold queries MUST use WHERE timestamp >= ... AND timestamp < ... so only
--   relevant cold partitions are scanned (no full cold history scan).
-- - 14.4M rows/day: ~167 inserts/sec average; batch inserts by partition.
-- - Use tablespaces to place hot on fast storage, cold on cheaper storage.
-- -----------------------------------------------------------------------------
