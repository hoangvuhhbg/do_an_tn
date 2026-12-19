package com.example.videoservice.repository;

import com.example.videoservice.entity.Video;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** Phần tìm theo tiêu đề. Phần tìm theo nghĩa nằm ở FastAPI. */
public interface SearchVideoRepository extends Repository<Video, String> {

    /**
     * Từ khóa phải nằm ở đầu một từ: "war" khớp "War Games", "Star Wars" nhưng không khớp "Edward".
     * Thêm dấu cách vào đầu hai chuỗi rồi tìm chuỗi con. Không dùng LIKE để % và _ được coi là chữ thường.
     * normalize(NFC) vì một chữ tiếng Việt có dấu có thể được mã hóa theo hai cách.
     * Thứ tự: trùng cả tiêu đề, bắt đầu bằng từ khóa, chứa trọn từ, cuối cùng là khớp một phần từ.
     */
    @Query(value = """
            SELECT s.id
            FROM (SELECT v.id, v.created_at, lower(normalize(v.title, NFC)) AS title
                  FROM video v WHERE v.status = 'COMPLETED') s
            CROSS JOIN (SELECT lower(normalize(CAST(:q AS text), NFC)) AS q) k
            WHERE position(' ' || k.q IN ' ' || s.title) > 0
            ORDER BY CASE WHEN s.title = k.q THEN 0
                          WHEN position(k.q || ' ' IN s.title || ' ') = 1 THEN 1
                          WHEN position(' ' || k.q || ' ' IN ' ' || s.title || ' ') > 0 THEN 2
                          ELSE 3 END,
                     s.created_at DESC NULLS LAST, s.id
            LIMIT :limit
            """, nativeQuery = true)
    List<String> findIdsByTitle(@Param("q") String q, @Param("limit") int limit);
}
