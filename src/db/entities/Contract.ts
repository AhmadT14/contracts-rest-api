import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index
} from "typeorm";
import { Profile } from "./Profile.js";

@Entity("contracts")
@Index("IDX_contracts_clientId", ["clientId"])
@Index("IDX_contracts_contractorId", ["contractorId"])
export class Contract {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "text" })
  terms!: string;

  @Column({
    type: "enum",
    enum: ["new", "in_progress", "terminated"],
    default: "new"
  })
  status!: "new" | "in_progress" | "terminated";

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

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt!: Date;
}
