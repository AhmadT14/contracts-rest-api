import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Check
} from "typeorm";

@Entity("profile")
@Check(`"balance" >= 0`)
export class Profile {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", unique: true, nullable: false })
  userName!: string;

  @Column({ type: "varchar", nullable: false })
  passwordHash!: string;

  @Column({ type: "varchar", nullable: false })
  firstName!: string;

  @Column({ type: "varchar", nullable: false })
  lastName!: string;

  @Column({ type: "varchar", nullable: true })
  profession!: string | null;

  @Column({
    type: "enum",
    enum: ["client", "contractor"],
    nullable: false
  })
  type!: "client" | "contractor";

  @Column({
    type: "decimal",
    precision: 12,
    scale: 2,
    default: 0,
    nullable: false
  })
  balance!: number;

  @Column({
    type: "boolean",
    default: false,
    nullable: false
  })
  isAdmin!: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt!: Date;
}
