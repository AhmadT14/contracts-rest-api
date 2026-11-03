import { MigrationInterface, QueryRunner } from "typeorm";

export class EnableUuidOssp1793281413559 implements MigrationInterface {
  name = "EnableUuidOssp1793281413559";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS "uuid-ossp"`);
  }
}
