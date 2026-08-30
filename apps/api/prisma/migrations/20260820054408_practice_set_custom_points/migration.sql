-- AlterTable
ALTER TABLE "practice_set_questions" ADD COLUMN     "points" DECIMAL(4,2);

-- AlterTable
ALTER TABLE "practice_sets" ADD COLUMN     "use_custom_points" BOOLEAN NOT NULL DEFAULT false;
