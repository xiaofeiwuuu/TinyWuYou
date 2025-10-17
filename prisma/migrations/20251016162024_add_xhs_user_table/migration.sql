/*
  Warnings:

  - You are about to drop the column `avatar` on the `xhs_note` table. All the data in the column will be lost.
  - You are about to drop the column `nickname` on the `xhs_note` table. All the data in the column will be lost.
  - You are about to alter the column `add_ts` on the `xhs_note` table. The data in that column could be lost. The data in that column will be cast from `Int` to `BigInt`.
  - You are about to alter the column `last_modify_ts` on the `xhs_note` table. The data in that column could be lost. The data in that column will be cast from `Int` to `BigInt`.
  - You are about to alter the column `last_update_time` on the `xhs_note` table. The data in that column could be lost. The data in that column will be cast from `Int` to `BigInt`.
  - You are about to alter the column `time` on the `xhs_note` table. The data in that column could be lost. The data in that column will be cast from `Int` to `BigInt`.
  - You are about to alter the column `add_ts` on the `xhs_note_comment` table. The data in that column could be lost. The data in that column will be cast from `Int` to `BigInt`.
  - You are about to alter the column `create_time` on the `xhs_note_comment` table. The data in that column could be lost. The data in that column will be cast from `Int` to `BigInt`.
  - You are about to alter the column `last_modify_ts` on the `xhs_note_comment` table. The data in that column could be lost. The data in that column will be cast from `Int` to `BigInt`.

*/
-- CreateTable
CREATE TABLE "xhs_user" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "user_id" TEXT NOT NULL,
    "nickname" TEXT,
    "avatar" TEXT,
    "ip_location" TEXT,
    "description" TEXT,
    "note_count" INTEGER NOT NULL DEFAULT 0,
    "follow_count" TEXT,
    "fans_count" TEXT,
    "interaction_count" TEXT,
    "add_ts" BIGINT,
    "last_modify_ts" BIGINT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_xhs_note" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "note_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "ip_location" TEXT,
    "type" TEXT,
    "title" TEXT,
    "description" TEXT,
    "video_url" TEXT,
    "time" BIGINT,
    "last_update_time" BIGINT,
    "liked_count" TEXT,
    "collected_count" TEXT,
    "comment_count" TEXT,
    "share_count" TEXT,
    "image_list" TEXT,
    "tag_list" TEXT,
    "note_url" TEXT,
    "source_keyword" TEXT,
    "xsec_token" TEXT,
    "add_ts" BIGINT,
    "last_modify_ts" BIGINT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "xhs_note_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "xhs_user" ("user_id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_xhs_note" ("add_ts", "collected_count", "comment_count", "created_at", "description", "id", "image_list", "ip_location", "last_modify_ts", "last_update_time", "liked_count", "note_id", "note_url", "share_count", "source_keyword", "tag_list", "time", "title", "type", "updated_at", "user_id", "video_url", "xsec_token") SELECT "add_ts", "collected_count", "comment_count", "created_at", "description", "id", "image_list", "ip_location", "last_modify_ts", "last_update_time", "liked_count", "note_id", "note_url", "share_count", "source_keyword", "tag_list", "time", "title", "type", "updated_at", "user_id", "video_url", "xsec_token" FROM "xhs_note";
DROP TABLE "xhs_note";
ALTER TABLE "new_xhs_note" RENAME TO "xhs_note";
CREATE UNIQUE INDEX "xhs_note_note_id_key" ON "xhs_note"("note_id");
CREATE INDEX "xhs_note_user_id_idx" ON "xhs_note"("user_id");
CREATE INDEX "xhs_note_user_id_note_id_idx" ON "xhs_note"("user_id", "note_id");
CREATE TABLE "new_xhs_note_comment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "comment_id" TEXT NOT NULL,
    "note_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "nickname" TEXT,
    "avatar" TEXT,
    "ip_location" TEXT,
    "content" TEXT,
    "create_time" BIGINT,
    "sub_comment_count" INTEGER,
    "like_count" TEXT,
    "pictures" TEXT,
    "parent_comment_id" TEXT,
    "add_ts" BIGINT,
    "last_modify_ts" BIGINT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "xhs_note_comment_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "xhs_note" ("note_id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_xhs_note_comment" ("add_ts", "avatar", "comment_id", "content", "create_time", "created_at", "id", "ip_location", "last_modify_ts", "like_count", "nickname", "note_id", "parent_comment_id", "pictures", "sub_comment_count", "updated_at", "user_id") SELECT "add_ts", "avatar", "comment_id", "content", "create_time", "created_at", "id", "ip_location", "last_modify_ts", "like_count", "nickname", "note_id", "parent_comment_id", "pictures", "sub_comment_count", "updated_at", "user_id" FROM "xhs_note_comment";
DROP TABLE "xhs_note_comment";
ALTER TABLE "new_xhs_note_comment" RENAME TO "xhs_note_comment";
CREATE UNIQUE INDEX "xhs_note_comment_comment_id_key" ON "xhs_note_comment"("comment_id");
CREATE INDEX "xhs_note_comment_note_id_idx" ON "xhs_note_comment"("note_id");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "xhs_user_user_id_key" ON "xhs_user"("user_id");
