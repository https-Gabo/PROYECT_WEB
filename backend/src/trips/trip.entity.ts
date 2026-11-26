import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { Route } from '../routes/route.entity';
import { Seat } from './seat.entity';
import { Booking } from '../bookings/booking.entity';

@Entity('trips')
export class Trip {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  routeId: string;

  @ManyToOne(() => Route, (route) => route.trips, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'routeId' })
  route: Route;

  @Column({ type: 'timestamptz' })
  departureTime: Date;

  @Column({ length: 40, default: 'Unidad CHH-01' })
  busUnit: string;

  @Column({ type: 'int', default: 32 })
  totalSeats: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @OneToMany(() => Seat, (seat) => seat.trip, { cascade: true })
  seats: Seat[];

  @OneToMany(() => Booking, (booking) => booking.trip)
  bookings: Booking[];

  @CreateDateColumn()
  createdAt: Date;
}
