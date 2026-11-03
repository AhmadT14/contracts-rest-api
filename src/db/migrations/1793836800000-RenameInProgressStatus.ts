import { MigrationInterface, QueryRunner } from "typeorm";

// The spec names the active status in_progress; existing rows keep their status.
export class RenameInProgressStatus1793836800000 implements MigrationInterface {
  name = "RenameInProgressStatus1793836800000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."contracts_status_enum" RENAME VALUE 'inProgress' TO 'in_progress'`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."contracts_status_enum" RENAME VALUE 'in_progress' TO 'inProgress'`
    );
  }
}
