import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { Route } from '../routes/route.entity';

@Entity('bus_layouts')
export class BusLayout {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 80, unique: true })
  name: string;

  @Column({ type: 'int' })
  rows: number;

  @Column({ type: 'jsonb' })
  columns: string[];

  @Column({ type: 'int', default: 2 })
  aisleAfterIndex: number;

  @Column({ type: 'int' })
  totalSeats: number;

  @OneToMany(() => Route, (route) => route.busLayout)
  routes: Route[];

  @CreateDateColumn()
  createdAt: Date;
}
