-- DropForeignKey
ALTER TABLE "exam_matrix" DROP CONSTRAINT "exam_matrix_difficulty_level_id_fkey";

-- DropForeignKey
ALTER TABLE "exam_matrix" DROP CONSTRAINT "exam_matrix_exam_id_fkey";

-- AlterTable
ALTER TABLE "exams" ADD COLUMN     "random_question_count" INTEGER;

-- DropTable
DROP TABLE "exam_matrix";

