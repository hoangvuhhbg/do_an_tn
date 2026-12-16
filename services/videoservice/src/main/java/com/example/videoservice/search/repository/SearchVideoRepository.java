package com.example.videoservice.search.repository;

import com.example.videoservice.entity.Video;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** Phần khớp tiêu đề của VideoDAO.searchVideo (phần theo nghĩa nằm ở FastAPI). Chỉ lấy video COMPLETED (A5). */
public interface SearchVideoRepository extends Repository<Video, String> {

    /**
     * Video có từ khóa nằm ở ĐẦU MỘT TỪ bất kỳ trong tiêu đề, không phân biệt hoa thường: "war" khớp "War Games",
     * "Star Wars" nhưng không khớp "Edward Scissorhands". Cách làm: thêm dấu cách vào trước cả hai chuỗi rồi tìm chuỗi con.
     * Không dùng LIKE/regex nên ký tự % _ ( ... trong từ khóa là chữ thường, và tiếng Việt có dấu khớp đúng.
     * normalize(NFC): cùng một chữ có dấu có thể được lưu theo hai cách mã hóa, đưa về một dạng rồi mới so.
     * Thứ tự: trùng cả tiêu đề → bắt đầu bằng trọn từ khóa → chứa trọn từ khóa → chỉ khớp phần đầu của từ
     * ("war" – "Warriors"); bằng nhau thì video mới hơn trước.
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
