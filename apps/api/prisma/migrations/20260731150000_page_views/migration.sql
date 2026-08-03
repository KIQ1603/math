-- CreateTable
CREATE TABLE "page_views" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL DEFAULT 1,
    "user_id" INTEGER,
    "path" TEXT NOT NULL,
    "referrer" TEXT,
    "device_type" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_views_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "page_views_tenant_id_created_at_idx" ON "page_views"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "page_views_tenant_id_path_idx" ON "page_views"("tenant_id", "path");

-- AddForeignKey
ALTER TABLE "page_views" ADD CONSTRAINT "page_views_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

