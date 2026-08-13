-- Backfill existing rows as 'published' (they were already live before this
-- column existed), then switch the column default to 'draft' so every new
-- textbook set created from now on starts unpublished until an admin flips it.
ALTER TABLE "textbook_sets" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'published';
ALTER TABLE "textbook_sets" ALTER COLUMN "status" SET DEFAULT 'draft';
