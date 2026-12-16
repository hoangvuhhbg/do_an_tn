package com.example.videoservice.search;

import com.example.videoservice.entity.Video;
import com.example.videoservice.search.repository.SearchVideoRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;

import java.text.Normalizer;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Quy tắc khớp tiêu đề nằm trong câu SQL nên phải chạy trên PostgreSQL thật (docker compose up -d), như
 * VideoserviceApplicationTests. @DataJpaTest rollback sau mỗi test: video thử không được ghi lại vào DB.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class SearchVideoRepositoryTest {

    /** Lớn hơn số video trong DB để kết quả không bị cắt. */
    private static final int ALL = 100_000;

    @Autowired SearchVideoRepository repository;
    @Autowired TestEntityManager em;

    private String video(String id, String title, String status) {
        Video v = new Video();
        v.setId(id);
        v.setObjectKey(id + ".mp4");
        v.setTitle(title);
        v.setStatus(status);
        em.persistAndFlush(v);
        return id;
    }

    private String video(String id, String title) {
        return video(id, title, "COMPLETED");
    }

    private List<String> find(String q) {
        return repository.findIdsByTitle(q, ALL);
    }

    @Test
    void khopDauTu_khongKhopGiuaTu() {
        String games = video("test-war-1", "War Games");
        String star = video("test-war-2", "Star Wars");
        String edward = video("test-war-3", "Edward Scissorhands");
        assertThat(find("war")).contains(games, star).doesNotContain(edward);
        assertThat(find("WAR")).contains(games, star).doesNotContain(edward);
    }

    @Test
    void tiengVietCoDau() {
        String pho = video("test-vn-1", "Hướng dẫn nấu phở bò");
        assertThat(find("nấu phở")).contains(pho);
        assertThat(find("NẤU PHỞ")).contains(pho);
        assertThat(find("Hướng dẫn nấu phở bò").get(0)).isEqualTo(pho);
        assertThat(find("ấu phở")).doesNotContain(pho);
    }

    @Test
    void tiengVietMaHoaToHop() {
        String nfd = video("test-vn-2", Normalizer.normalize("Hướng dẫn nấu phở gà", Normalizer.Form.NFD));
        assertThat(find("nấu phở")).contains(nfd);
        assertThat(find(Normalizer.normalize("nấu phở", Normalizer.Form.NFD))).contains(nfd);
    }

    @Test
    void thuTu_trungHet_batDau_tronTu_dauTu() {
        String prefix = video("test-ord-4", "Zzqwarriors of Virtue");
        String whole = video("test-ord-3", "My Zzqwar Story");
        String starts = video("test-ord-2", "Zzqwar Games");
        String exact = video("test-ord-1", "zzqwar");
        assertThat(find("Zzqwar")).containsExactly(exact, starts, whole, prefix);
    }

    @Test
    void kyTuDacBietLaChuThuong() {
        String percent = video("test-esc-1", "Zzq 100% (live)");
        String other = video("test-esc-2", "Zzq 1000 songs");
        assertThat(find("zzq 100%")).containsExactly(percent);
        assertThat(find("(live")).contains(percent);
        assertThat(find("zzq_100")).doesNotContain(percent, other);
    }

    @Test
    void chiLayVideoCompleted() {
        video("test-st-1", "Zzqwar blocked", "BLOCKED");
        video("test-st-2", "Zzqwar draft", "DRAFT");
        String ok = video("test-st-3", "Zzqwar ok");
        assertThat(find("zzqwar")).containsExactly(ok);
    }
}
