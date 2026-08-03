-- CreateTable
CREATE TABLE "lesson_part_progress" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL DEFAULT 1,
    "student_id" INTEGER NOT NULL,
    "lesson_id" INTEGER NOT NULL,
    "part" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_part_progress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lesson_part_progress_student_id_lesson_id_part_key" ON "lesson_part_progress"("student_id", "lesson_id", "part");

-- AddForeignKey
ALTER TABLE "lesson_part_progress" ADD CONSTRAINT "lesson_part_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_part_progress" ADD CONSTRAINT "lesson_part_progress_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
