import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  RelationId,
  CreateDateColumn,
  UpdateDateColumn,
  Check
} from "typeorm";
import { Contract } from "./Contract.js";

@Entity("job")
@Check(`"price" > 0`)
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

  @Column({ type: "timestamp", nullable: true })
  paymentDate!: Date | null;

  @ManyToOne(() => Contract, { nullable: false })
  @JoinColumn({ name: "contractId" })
  contract!: Contract;

  @RelationId((job: Job) => job.contract)
  contractId!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
