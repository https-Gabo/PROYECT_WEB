import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialEnterpriseSchema1732640000000
  implements MigrationInterface
{
  name = 'InitialEnterpriseSchema1732640000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "seats_status_enum" AS ENUM ('AVAILABLE', 'LOCKED', 'SOLD');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bus_layouts" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(80) NOT NULL,
        "rows" integer NOT NULL,
        "columns" jsonb NOT NULL,
        "aisleAfterIndex" integer NOT NULL DEFAULT 2,
        "totalSeats" integer NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_bus_layouts_name" UNIQUE ("name"),
        CONSTRAINT "PK_bus_layouts_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "routes" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "originState" character varying(120) NOT NULL,
        "originCode" character varying(10) NOT NULL,
        "destinationState" character varying(120) NOT NULL,
        "destinationCode" character varying(10) NOT NULL,
        "basePrice" numeric(10,2) NOT NULL,
        "durationMinutes" integer NOT NULL,
        "distanceKm" integer NOT NULL DEFAULT 500,
        "serviceClass" character varying(60) NOT NULL DEFAULT 'Ejecutivo Plus',
        "description" character varying(300),
        "isActive" boolean NOT NULL DEFAULT true,
        "busLayoutId" uuid,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_routes_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_routes_bus_layout" FOREIGN KEY ("busLayoutId") REFERENCES "bus_layouts"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "routes" ADD COLUMN IF NOT EXISTS "busLayoutId" uuid
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "trips" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "routeId" uuid NOT NULL,
        "departureTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "busUnit" character varying(40) NOT NULL DEFAULT 'Unidad CHH-01',
        "totalSeats" integer NOT NULL DEFAULT 32,
        "price" numeric(10,2) NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_trips_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_trips_route" FOREIGN KEY ("routeId") REFERENCES "routes"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_trips_route_departure" ON "trips" ("routeId", "departureTime")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bookings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "bookingCode" character varying(20) NOT NULL,
        "tripId" uuid NOT NULL,
        "passengerName" character varying(160) NOT NULL,
        "passengerEmail" character varying(160) NOT NULL,
        "passengerPhone" character varying(30) NOT NULL,
        "totalAmount" numeric(10,2) NOT NULL,
        "sessionId" character varying(160) NOT NULL,
        "identityDocPath" character varying(255),
        "identityDocOriginalName" character varying(255),
        "identityDocMimeType" character varying(120),
        "identityVerifiedUploaded" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_bookings_code" UNIQUE ("bookingCode"),
        CONSTRAINT "PK_bookings_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_bookings_trip" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bookings_created_at" ON "bookings" ("createdAt" DESC)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "seats" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tripId" uuid NOT NULL,
        "seatNumber" character varying(10) NOT NULL,
        "rowNumber" integer NOT NULL,
        "columnLetter" character varying(2) NOT NULL,
        "status" "seats_status_enum" NOT NULL DEFAULT 'AVAILABLE',
        "lockedBySession" character varying(160),
        "lockExpiresAt" TIMESTAMP WITH TIME ZONE,
        "bookingId" uuid,
        CONSTRAINT "UQ_seats_trip_number" UNIQUE ("tripId", "seatNumber"),
        CONSTRAINT "PK_seats_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_seats_trip" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_seats_booking" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_seats_trip_status" ON "seats" ("tripId", "status")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_seats_lock_expires" ON "seats" ("status", "lockExpiresAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "seats"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "bookings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "trips"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "routes"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "bus_layouts"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "seats_status_enum"`);
  }
}
