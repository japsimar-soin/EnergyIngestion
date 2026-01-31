/**
 * 24h performance summary for a vehicle.
 * Uses indexed paths only; EXPLAIN will show partition pruning + index scans.
 *
 * Indexes used:
 * - vehicle_meter: PK (vehicle_id)
 * - vehicle_telemetry_hot: idx_vehicle_telemetry_hot_vehicle_time (vehicle_id, timestamp)
 * - meter_telemetry_hot: idx_meter_telemetry_hot_meter_time (meter_id, timestamp)
 *
 * Time window is bound so only partitions overlapping the 24h window are scanned.
 */
export const PERFORMANCE_24H_QUERY = `
WITH params AS (
  SELECT $1::uuid AS v_id, $2::timestamptz AS w_start, $3::timestamptz AS w_end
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
  (SELECT avg_battery_temp FROM v_agg) AS avg_battery_temp
`;

export interface Performance24hRow {
	total_ac: string;
	total_dc: string;
	avg_battery_temp: string | null;
}
