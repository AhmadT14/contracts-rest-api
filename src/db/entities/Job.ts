import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Check,
  Index
} from "typeorm";
import { Contract } from "./Contract.js";

@Entity("job")
@Check(`"price" > 0`)
@Index("IDX_job_contractId", ["contractId"])
export class Job {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "text", nullable: false })
  description!: string;

  @Column({
    type: "decimal",
    precision: 8,
    scale: 2,
    nullable: false
  })
  price!: number;

  @Column({ nullable: false, default: false })
  paid!: boolean;

  @Column({ type: "timestamptz", nullable: true })
  paymentDate!: Date | null;

  @ManyToOne(() => Contract, { nullable: false })
  @JoinColumn({ name: "contractId" })
  contract!: Contract;

  @Column()
  contractId!: string;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt!: Date;
}
