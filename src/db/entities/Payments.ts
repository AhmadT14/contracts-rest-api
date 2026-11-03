import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Check,
  Index
} from "typeorm";
import { Profile } from "./Profile.js";
import { Job } from "./Job.js";

@Entity("payments")
@Check(`"payment" > 0`)
@Check(`"payerId" <> "receiverId"`)
@Index("IDX_payments_completed_createdAt", ["createdAt"], {
  where: `"status" = 'completed'`
})
@Index("IDX_payments_payerId", ["payerId"])
@Index("IDX_payments_receiverId", ["receiverId"])
export class Payments {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column()
  payerId!: string;

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "payerId" })
  payer!: Profile;

  @Column()
  receiverId!: string;

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "receiverId" })
  receiver!: Profile;

  @Column()
  jobId!: string;

  @ManyToOne(() => Job, { nullable: false })
  @JoinColumn({ name: "jobId" })
  job!: Job;

  @Column({ type: "decimal", precision: 8, scale: 2 })
  payment!: number;

  @Column({
    type: "enum",
    enum: ["completed", "failed"],
    default: "failed"
  })
  status!: "completed" | "failed";

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;
}
