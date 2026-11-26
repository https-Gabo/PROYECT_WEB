import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { Trip } from './trip.entity';
import { Booking } from '../bookings/booking.entity';

export enum SeatStatus {
  AVAILABLE = 'AVAILABLE',
  LOCKED = 'LOCKED',
  SOLD = 'SOLD',
}

@Entity('seats')
@Unique(['tripId', 'seatNumber'])
@Index(['tripId', 'status'])
export class Seat {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tripId: string;

  @ManyToOne(() => Trip, (trip) => trip.seats, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip;

  @Column({ length: 10 })
  seatNumber: string;

  @Column({ type: 'int' })
  rowNumber: number;

  @Column({ length: 2 })
  columnLetter: string;

  @Column({
    type: 'enum',
    enum: SeatStatus,
    default: SeatStatus.AVAILABLE,
  })
  status: SeatStatus;

  @Column({ type: 'varchar', length: 120, nullable: true })
  lockedBySession: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  lockExpiresAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  bookingId: string | null;

  @ManyToOne(() => Booking, (booking) => booking.seats, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'bookingId' })
  booking: Booking | null;
}
