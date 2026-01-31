# EXPLAIN for 24h performance query

Use this to verify **no full table scans** and **indexed paths** only.

## 1. Run EXPLAIN (ANALYZE, BUFFERS)

In `psql` or any PostgreSQL client, after substituting a real `vehicle_id` and 24h window:

```sql
EXPLAIN (ANALYZE, BUFFERS)
WITH params AS (
  SELECT
    'a1b2c3d4-e5f6-4789-a012-345678901234'::uuid AS v_id,
    (NOW() - INTERVAL '24 hours')::timestamptz AS w_start,
    NOW()::timestamptz AS w_end
),
vm AS (
  SELECT meter_id FROM vehicle_meter WHERE vehicle_id = (SELECT v_id FROM params)
),
v_agg AS (
  SELECT
    COALESCE(SUM(kwh_delivered_dc), 0)::numeric AS total_dc,
    AVG(battery_temp)::numeric AS avg_battery_temp
  FROM vehicle_telemetry_hot
  WHERE vehicle_id = (SELECT v_id FROM params)
    AND timestamp >= (SELECT w_start FROM params)
    AND timestamp < (SELECT w_end FROM params)
),
m_agg AS (
  SELECT COALESCE(SUM(kwh_consumed_ac), 0)::numeric AS total_ac
  FROM meter_telemetry_hot
  WHERE meter_id = (SELECT meter_id FROM vm LIMIT 1)
    AND timestamp >= (SELECT w_start FROM params)
    AND timestamp < (SELECT w_end FROM params)
)
SELECT
  (SELECT total_ac FROM m_agg) AS total_ac,
  (SELECT total_dc FROM v_agg) AS total_dc,
  (SELECT avg_battery_temp FROM v_agg) AS avg_battery_temp;
```

## 2. What to expect

- **vehicle_meter**: `Index Scan` or `Index Only Scan` on `vehicle_meter_pkey` (vehicle_id).
- **vehicle_telemetry_hot**: `Partition Prune` to 1–2 day partitions, then `Index Scan` on `idx_vehicle_telemetry_hot_vehicle_time` (vehicle_id, timestamp). No `Seq Scan`.
- **meter_telemetry_hot**: `Partition Prune` to 1–2 day partitions, then `Index Scan` on `idx_meter_telemetry_hot_meter_time` (meter_id, timestamp). No `Seq Scan`.

## 3. Indexes required

From `docs/schema/002_analytics_vehicle_meter_and_indexes.sql`:

- `vehicle_meter`: PK on (vehicle_id).
- `idx_vehicle_telemetry_hot_vehicle_time` on vehicle_telemetry_hot (vehicle_id, timestamp).
- `idx_meter_telemetry_hot_meter_time` on meter_telemetry_hot (meter_id, timestamp).

Cold tables are **not** used for the 24h window (data is in hot only).
