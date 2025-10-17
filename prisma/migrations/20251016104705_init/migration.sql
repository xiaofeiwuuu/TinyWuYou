-- CreateTable
CREATE TABLE "xhs_note" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "note_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "nickname" TEXT,
    "avatar" TEXT,
    "ip_location" TEXT,
    "type" TEXT,
    "title" TEXT,
    "description" TEXT,
    "video_url" TEXT,
    "time" INTEGER,
    "last_update_time" INTEGER,
    "liked_count" TEXT,
    "collected_count" TEXT,
    "comment_count" TEXT,
    "share_count" TEXT,
    "image_list" TEXT,
    "tag_list" TEXT,
    "note_url" TEXT,
    "source_keyword" TEXT,
    "xsec_token" TEXT,
    "add_ts" INTEGER,
    "last_modify_ts" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "xhs_note_comment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "comment_id" TEXT NOT NULL,
    "note_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "nickname" TEXT,
    "avatar" TEXT,
    "ip_location" TEXT,
    "content" TEXT,
    "create_time" INTEGER,
    "sub_comment_count" INTEGER,
    "like_count" TEXT,
    "pictures" TEXT,
    "parent_comment_id" TEXT,
    "add_ts" INTEGER,
    "last_modify_ts" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "xhs_note_comment_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "xhs_note" ("note_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "xhs_note_note_id_key" ON "xhs_note"("note_id");

-- CreateIndex
CREATE UNIQUE INDEX "xhs_note_comment_comment_id_key" ON "xhs_note_comment"("comment_id");

-- CreateIndex
CREATE INDEX "xhs_note_comment_note_id_idx" ON "xhs_note_comment"("note_id");
