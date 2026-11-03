import { MigrationInterface, QueryRunner } from "typeorm";

export class DropPaymentStatusDefault1794096000000 implements MigrationInterface {
  name = "DropPaymentStatusDefault1794096000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payments" ALTER COLUMN "status" DROP DEFAULT`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payments" ALTER COLUMN "status" SET DEFAULT 'failed'`
    );
  }
}
