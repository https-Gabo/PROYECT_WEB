import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Trip } from '../trips/trip.entity';
import { BusLayout } from '../trips/bus-layout.entity';

@Entity('routes')
export class Route {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  originState: string;

  @Column({ length: 10 })
  originCode: string;

  @Column({ length: 120 })
  destinationState: string;

  @Column({ length: 10 })
  destinationCode: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number;

  @Column({ type: 'int' })
  durationMinutes: number;

  @Column({ type: 'int', default: 500 })
  distanceKm: number;

  @Column({ length: 60, default: 'Ejecutivo Plus' })
  serviceClass: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  description: string | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'uuid', nullable: true })
  busLayoutId: string | null;

  @ManyToOne(() => BusLayout, (layout) => layout.routes, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'busLayoutId' })
  busLayout: BusLayout | null;

  @OneToMany(() => Trip, (trip) => trip.route, { cascade: true })
  trips: Trip[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
