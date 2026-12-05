-- AlterTable
ALTER TABLE "ghost_seat_recommendations" ADD COLUMN     "paused_for_leave" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "ghost_seat_recommendations"
    DROP CONSTRAINT "ghost_seat_recommendations_pause",
    ADD CONSTRAINT "ghost_seat_recommendations_pause_cause" CHECK (
        ("paused_at" IS NULL AND "pause_transfer_id" IS NULL AND NOT "paused_for_leave")
        OR ("paused_at" IS NOT NULL AND (("pause_transfer_id" IS NOT NULL) <> "paused_for_leave"))
    );
