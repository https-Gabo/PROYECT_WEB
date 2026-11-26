import { DataSource } from 'typeorm';
import { BusLayout } from '../trips/bus-layout.entity';
import { Route } from '../routes/route.entity';
import { Trip } from '../trips/trip.entity';
import { Seat } from '../trips/seat.entity';
import { Booking } from '../bookings/booking.entity';
import { InitialEnterpriseSchema1732640000000 } from './migrations/1732640000000-InitialEnterpriseSchema';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USER || 'chihuahuenos',
  password: process.env.DB_PASSWORD || 'chihuahuenos_pass',
  database: process.env.DB_NAME || 'chihuahuenos_db',
  entities: [BusLayout, Route, Trip, Seat, Booking],
  migrations: [InitialEnterpriseSchema1732640000000],
});
