-- DropForeignKey
ALTER TABLE "exams" DROP CONSTRAINT "exams_exam_category_id_fkey";

-- AlterTable
ALTER TABLE "exams" ADD COLUMN     "custom_category_name" TEXT,
ALTER COLUMN "exam_category_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_exam_category_id_fkey" FOREIGN KEY ("exam_category_id") REFERENCES "exam_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

