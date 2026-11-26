import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { Trip } from '../trips/trip.entity';
import { Seat } from '../trips/seat.entity';

@Entity('bookings')
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 20, unique: true })
  bookingCode: string;

  @Column({ type: 'uuid' })
  tripId: string;

  @ManyToOne(() => Trip, (trip) => trip.bookings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip;

  @Column({ length: 160 })
  passengerName: string;

  @Column({ length: 160 })
  passengerEmail: string;

  @Column({ length: 30 })
  passengerPhone: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  totalAmount: number;

  @Column({ length: 120 })
  sessionId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  identityDocPath: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  identityDocOriginalName: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  identityDocMimeType: string | null;

  @Column({ default: false })
  identityVerifiedUploaded: boolean;

  @OneToMany(() => Seat, (seat) => seat.booking)
  seats: Seat[];

  @CreateDateColumn()
  createdAt: Date;
}
