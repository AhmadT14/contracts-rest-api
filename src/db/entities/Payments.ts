import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  RelationId,
  CreateDateColumn,
  Check
} from "typeorm";
import { Profile } from "./Profile.js";
import { Job } from "./Job.js";

@Entity("payments")
@Check(`"payment" > 0`)
@Check(`"payerId" <> "receiverId"`)
export class Payments {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "payerId" })
  payer!: Profile;

  @RelationId((payment: Payments) => payment.payer)
  payerId!: string;

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "receiverId" })
  receiver!: Profile;

  @RelationId((payment: Payments) => payment.receiver)
  receiverId!: string;

  @ManyToOne(() => Job, { nullable: false })
  @JoinColumn({ name: "jobId" })
  job!: Job;

  @RelationId((payment: Payments) => payment.job)
  jobId!: string;

  @Column({
    type: "decimal",
    precision: 8,
    scale: 2,
    nullable: false
  })
  payment!: number;

  @Column({
    type: "enum",
    enum: ["pending", "completed", "failed"],
    default: "pending",
    nullable: false
  })
  status!: "pending" | "completed" | "failed";

  @CreateDateColumn()
  createdAt!: Date;
}
