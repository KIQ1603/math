-- DropForeignKey
ALTER TABLE "classes" DROP CONSTRAINT "classes_program_type_id_fkey";

-- AlterTable
ALTER TABLE "classes" ALTER COLUMN "program_type_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "classes" ADD CONSTRAINT "classes_program_type_id_fkey" FOREIGN KEY ("program_type_id") REFERENCES "program_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
