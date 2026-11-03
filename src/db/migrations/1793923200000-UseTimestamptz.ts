import { MigrationInterface, QueryRunner } from "typeorm";

const columns = [
  ["profile", "createdAt"],
  ["profile", "updatedAt"],
  ["contracts", "createdAt"],
  ["contracts", "updatedAt"],
  ["job", "paymentDate"],
  ["job", "createdAt"],
  ["job", "updatedAt"],
  ["payments", "createdAt"]
] as const;

export class UseTimestamptz1793923200000 implements MigrationInterface {
  name = "UseTimestamptz1793923200000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column] of columns) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE TIMESTAMP WITH TIME ZONE USING "${column}" AT TIME ZONE 'UTC'`
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column] of columns) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE TIMESTAMP WITHOUT TIME ZONE USING "${column}" AT TIME ZONE 'UTC'`
      );
    }
  }
}
