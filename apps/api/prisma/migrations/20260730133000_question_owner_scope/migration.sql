-- AlterTable
ALTER TABLE "questions" DROP COLUMN "is_public",
ADD COLUMN     "owner_scope" TEXT NOT NULL DEFAULT 'teacher';

