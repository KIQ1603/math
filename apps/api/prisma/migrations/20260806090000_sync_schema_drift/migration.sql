-- DropIndex
DROP INDEX "assignment_submissions_assignment_id_student_id_key";

-- AlterTable
ALTER TABLE "assignment_submissions" ADD COLUMN     "attempt_number" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "assignments" ADD COLUMN     "max_attempts" INTEGER DEFAULT 1,
ADD COLUMN     "score_mode" TEXT NOT NULL DEFAULT 'latest',
ADD COLUMN     "show_solution" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "chapters" ADD COLUMN     "is_premium_default" BOOLEAN;

-- AlterTable
ALTER TABLE "exams" DROP COLUMN "allow_multiple_attempts",
ADD COLUMN     "is_premium" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "max_attempts" INTEGER DEFAULT 1,
ADD COLUMN     "score_mode" TEXT NOT NULL DEFAULT 'latest',
ADD COLUMN     "show_solution" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "lessons" DROP COLUMN "pdf_url",
DROP COLUMN "theory_content",
DROP COLUMN "video_url",
ADD COLUMN     "is_premium_default" BOOLEAN;

-- AlterTable
ALTER TABLE "practice_sets" ADD COLUMN     "duration_minutes" INTEGER,
ADD COLUMN     "is_premium" BOOLEAN,
ADD COLUMN     "is_random" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "order_index" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "random_question_count" INTEGER;

-- AlterTable
ALTER TABLE "textbook_sets" ADD COLUMN     "is_premium_default" BOOLEAN;

-- AlterTable
ALTER TABLE "topic_groups" ADD COLUMN     "is_premium_default" BOOLEAN;

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "is_premium_default" BOOLEAN;

-- CreateTable
CREATE TABLE "lesson_content_blocks" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL DEFAULT 1,
    "lesson_id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "is_premium" BOOLEAN,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_content_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "assignment_submissions_assignment_id_student_id_attempt_num_key" ON "assignment_submissions"("assignment_id", "student_id", "attempt_number");

-- AddForeignKey
ALTER TABLE "lesson_content_blocks" ADD CONSTRAINT "lesson_content_blocks_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

