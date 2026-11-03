import { MigrationInterface, QueryRunner } from "typeorm";

export class RenamePaymentToAmount1794009600000 implements MigrationInterface {
  name = "RenamePaymentToAmount1794009600000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payments" DROP CONSTRAINT "CHK_40b90a7c4ac2eba8536368315c"`
    );
    await queryRunner.query(
      `ALTER TABLE "payments" RENAME COLUMN "payment" TO "amount"`
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD CONSTRAINT "CHK_3ced2a23005e13d7a988b92a17" CHECK ("amount" > 0)`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payments" DROP CONSTRAINT "CHK_3ced2a23005e13d7a988b92a17"`
    );
    await queryRunner.query(
      `ALTER TABLE "payments" RENAME COLUMN "amount" TO "payment"`
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD CONSTRAINT "CHK_40b90a7c4ac2eba8536368315c" CHECK ("payment" > 0)`
    );
  }
}
