-- Chạy một lần sau khi videoservice bản mới đã tạo cột video.view_count (video có trước đó đang là 0).
-- Chạy: docker exec -i streaming-postgres psql -U do_an -d do_an < docker/postgres/backfill-view-count.sql
-- Chỉ sửa video còn 0 lượt xem nên chạy lại không làm sai số đang có.
UPDATE video v SET view_count = w.c
FROM (SELECT video_id, count(*) AS c FROM watch_history GROUP BY video_id) w
WHERE w.video_id = v.id AND v.view_count = 0;
