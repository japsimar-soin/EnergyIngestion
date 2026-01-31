# Zynetic

High-scale energy ingestion and analytics: two telemetry streams (Meter AC, Vehicle DC + SoC), designed for **14.4 million records per day** with hot/cold storage, partition pruning, and indexed analytics.

## Setup and run

### Prerequisites

- Docker Engine 20.10+
- Docker Compose v2 (`docker compose`)

### 1. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set `POSTGRES_PASSWORD`. 

### 2. Start the service

```bash
docker compose up --build -d
```

This builds the NestJS app image, starts PostgreSQL, then starts the app. Both run in the background.

### 3. Apply schema

After the stack is up, create tables and indexes:

```bash
docker compose exec -T postgres psql -U zynetic -d zynetic < docs/schema/energy_telemetry_schema.ddl
docker compose exec -T postgres psql -U zynetic -d zynetic < docs/schema/002_analytics_vehicle_meter_and_indexes.sql
```

(If your shell doesn’t support the above, run the same SQL via `psql -f` or by pasting into `docker compose exec postgres psql -U zynetic -d zynetic`.)

### 4. Verify

```bash
docker compose ps
curl -s http://localhost:3000/v1/ingest -X POST -H "Content-Type: application/json" -d '{}'
```

A 400 response from ingest (invalid body) means the app is up. Example valid ingest:

```bash
# Meter
curl -s -X POST http://localhost:3000/v1/ingest -H "Content-Type: application/json" \
  -d '{"meterId":"a1b2c3d4-e5f6-4789-a012-345678901234","kwhConsumedAc":1.5,"voltage":230,"timestamp":"2025-01-31T12:00:00.000Z"}'

# Vehicle
curl -s -X POST http://localhost:3000/v1/ingest -H "Content-Type: application/json" \
  -d '{"vehicleId":"b2c3d4e5-f6a7-4890-b123-456789012345","soc":85.5,"kwhDeliveredDc":12.3,"batteryTemp":28,"timestamp":"2025-01-31T12:00:00.000Z"}'
```

---

## Architectural choices

### Two independent streams

Telemetry is split into two **uncorrelated** streams at ingest:

| Stream      | Source  | Key fields                                                       | Stored in                         |
| ----------- | ------- | ---------------------------------------------------------------- | --------------------------------- |
| **Meter**   | AC side | `meterId`, `kwhConsumedAc`, `voltage`, `timestamp`               | `meter_telemetry_hot` / `_cold`   |
| **Vehicle** | DC side | `vehicleId`, `soc`, `kwhDeliveredDc`, `batteryTemp`, `timestamp` | `vehicle_telemetry_hot` / `_cold` |

- **Ingest:** A single endpoint (`POST /v1/ingest`) accepts both shapes. Stream type is inferred from the payload (`meterId` vs `vehicleId`), validated with stream-specific DTOs, then routed to the correct persistence path. There is no shared key or join at write time.
- **Storage:** Meter and vehicle data live in separate tables and partitions. No foreign key links telemetry rows across streams.

### Correlating for analytics: vehicle–meter link

Analytics that need **both** AC (meter) and DC (vehicle) — e.g. efficiency = DC / AC — require a **logical link** between a vehicle and the meter that supplies it (e.g. home charger).

- **`vehicle_meter`** table: one row per vehicle, `(vehicle_id, meter_id)`, pointing to the “primary” meter for that vehicle.
- **Usage:** The 24h performance query uses `vehicle_meter` to get `meter_id` for a given `vehicle_id`, then aggregates:
  - **Total AC** from `meter_telemetry_*` for that meter in the time window.
  - **Total DC**, **avg battery temp** from `vehicle_telemetry_*` for that vehicle in the same window.
  - **Efficiency ratio** = Total DC / Total AC (when AC > 0).

So: **correlation is defined at read time via `vehicle_meter`**, not by co-locating or joining streams at write time. Ingestion stays simple and scalable; analytics get a clear, explicit association.

---

## Handling 14.4 million records per day

The design targets ~14.4M rows/day (~167/s average, higher at peak) with **write-heavy ingestion** and **read-heavy analytics** without full table scans.

### 1. Hot vs cold storage

| Layer    | Purpose          | Access pattern                | Tables             |
| -------- | ---------------- | ----------------------------- | ------------------ |
| **Hot**  | Current state    | High write rate, recent reads | `*_telemetry_hot`  |
| **Cold** | Historical audit | Append-only, rare reads       | `*_telemetry_cold` |

- **Hot:** Recent window (e.g. last 7–30 days). Single index per table (PK). **UPSERT** so the “latest” state per `(timestamp, entity_id)` is updated in place. Optimized for insert/update throughput.
- **Cold:** Older data. Filled by a **tiering job** (not shown here) that moves or copies from hot to cold. **INSERT only**; no updates. Enables compression and cheaper storage; analytics over history use cold with time-bounded, indexed queries.

### 2. Partitioning

- **Hot:** Partitioned by **day** (`RANGE (timestamp)`). Only the partition(s) for “today” (and possibly yesterday) receive writes; each partition stays bounded in size.
- **Cold:** Partitioned by **month**. Queries that need history use a time range so the planner only touches the relevant month partitions (partition pruning).

This keeps per-partition row counts manageable and avoids scanning entire tables.

### 3. Write path (ingestion)

- **Validation and routing:** One endpoint, polymorphic by payload shape → validate → route to meter or vehicle repository.
- **Hot only on ingest:** Each record is written to the **hot** table (upsert). Cold is populated asynchronously by the tiering process.
- **Single index on hot:** PK `(timestamp, entity_id)` only on hot tables to minimize index maintenance and keep inserts fast. Optional analytics indexes on hot (e.g. `(vehicle_id, timestamp)`) are added in a separate migration for read performance.

At 14.4M/day, batching and connection pooling (e.g. in the app or via a queue) are expected; the schema and single-index hot design support that.

### 4. Read path (analytics)

- **No full table scans:** Every analytical query is **time-bounded** and **entity-scoped** (e.g. `vehicle_id` + 24h window). The planner uses:
  - **Partition pruning** (only partitions overlapping the time range).
  - **Indexes** (e.g. `(vehicle_id, timestamp)` or `(meter_id, timestamp)`) so access is index scans, not sequential scans.
- **24h performance:** The provided analytics query reads **only hot tables** for the last 24 hours. Cold (historical) data is never scanned for this use case; historical analytics would use cold with the same pattern: time range + entity filter + indexes.

### 5. Summary

| Concern            | Choice                                                                              |
| ------------------ | ----------------------------------------------------------------------------------- |
| Volume             | Partitioning (day hot, month cold); small partitions per day.                       |
| Write load         | Hot = upsert, one PK index; ingest writes to hot only.                              |
| Historical storage | Cold = append-only; filled by tiering job.                                          |
| Analytics          | Time range + entity id → partition pruning + index scans; no full scans.            |
| 14.4M/day          | Supported by partitioning, single-index hot path, and optional batching in the app. |

---

```
docs/
  schema/          # DDL and migrations (hot/cold, vehicle_meter, indexes)
  analytics/       # EXPLAIN notes for performance query
  startup.md       # Detailed runbook and env reference
src/
  ingest/          # POST /v1/ingest: validation, stream detection, routing
  repository/      # Hot (upsert) and cold (insert) repositories; transaction runner
  analytics/       # GET /v1/analytics/performance/:vehicleId and query
```