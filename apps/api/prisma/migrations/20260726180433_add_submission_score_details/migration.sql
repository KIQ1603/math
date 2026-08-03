-- AlterTable
ALTER TABLE "assignment_submissions" ADD COLUMN     "correct_count" INTEGER,
ADD COLUMN     "total_questions" INTEGER;

-- AlterTable
ALTER TABLE "exam_submissions" ADD COLUMN     "correct_count" INTEGER,
ADD COLUMN     "total_questions" INTEGER;
