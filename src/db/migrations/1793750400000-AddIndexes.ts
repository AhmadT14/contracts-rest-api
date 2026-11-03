import { MigrationInterface, QueryRunner } from "typeorm";

export class AddIndexes1793750400000 implements MigrationInterface {
  name = "AddIndexes1793750400000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_payments_completed_createdAt" ON "payments" ("createdAt") WHERE "status" = 'completed'`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_payments_payerId" ON "payments" ("payerId")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_payments_receiverId" ON "payments" ("receiverId")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_contracts_clientId" ON "contracts" ("clientId")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_contracts_contractorId" ON "contracts" ("contractorId")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_job_contractId" ON "job" ("contractId")`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_job_contractId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_contracts_contractorId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_contracts_clientId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_payments_receiverId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_payments_payerId"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_payments_completed_createdAt"`
    );
  }
}
