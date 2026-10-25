import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  RelationId,
  CreateDateColumn,
  UpdateDateColumn
} from "typeorm";
import { Profile } from "./Profile.js";

@Entity("contracts")
export class Contract {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "text", nullable: false })
  terms!: string;

  @Column({
    type: "enum",
    enum: ["new", "inProgress", "terminated"],
    default: "new",
    nullable: false
  })
  status!: "new" | "inProgress" | "terminated";

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "clientId" })
  client!: Profile;

  @RelationId((contract: Contract) => contract.client)
  clientId!: string;

  @ManyToOne(() => Profile, { nullable: false })
  @JoinColumn({ name: "contractorId" })
  contractor!: Profile;

  @RelationId((contract: Contract) => contract.contractor)
  contractorId!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
