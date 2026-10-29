import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn
} from "typeorm";
import { Profile } from "./Profile.js";

@Entity("contracts")
export class Contract {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "text" })
  terms!: string;

  @Column({
    type: "enum",
    enum: ["new", "inProgress", "terminated"],
    default: "new"
  })
  status!: "new" | "inProgress" | "terminated";

  @Column()
  clientId!: string;

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "clientId" })
  client!: Profile;

  @Column()
  contractorId!: string;

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "contractorId" })
  contractor!: Profile;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
