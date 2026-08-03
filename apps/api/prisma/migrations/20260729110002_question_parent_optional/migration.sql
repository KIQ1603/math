-- AlterTable
ALTER TABLE "questions" ALTER COLUMN "parent_type" DROP NOT NULL,
ALTER COLUMN "parent_id" DROP NOT NULL;
