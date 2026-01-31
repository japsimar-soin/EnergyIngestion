import { Global, Module } from "@nestjs/common";
import { Pool } from "pg";
import { PG_POOL } from "./database.constants";
import { TransactionRunner } from "@/repository/transaction.runner";

export { PG_POOL };

@Global()
@Module({
	providers: [
		{
			provide: PG_POOL,
			useFactory: () =>
				new Pool({
					connectionString:
						process.env.DATABASE_URL ?? "postgres://localhost:5432/zynetic",
					max: 20,
					idleTimeoutMillis: 30000,
				}),
		},
		TransactionRunner,
	],
	exports: [PG_POOL, TransactionRunner],
})
export class DatabaseModule {}
