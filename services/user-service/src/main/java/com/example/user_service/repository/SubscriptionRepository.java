package com.example.user_service.repository;

import com.example.user_service.Entity.Subscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface SubscriptionRepository extends JpaRepository<Subscription, Long> {

    boolean existsBySubscriberIdAndChannelId(Long subscriberId, Long channelId);

    /** Chèn không lỗi khi trùng (hai request song song): ON CONFLICT DO NOTHING dựa vào unique (subscriber, channel). */
    @Modifying
    @Transactional
    @Query(value = "INSERT INTO subscriptions (subscriber_id, channel_id, subscribed_at) "
            + "VALUES (:subscriberId, :channelId, now()) ON CONFLICT (subscriber_id, channel_id) DO NOTHING",
            nativeQuery = true)
    int insertIgnoreDuplicate(@Param("subscriberId") Long subscriberId, @Param("channelId") Long channelId);

    long countByChannelId(Long channelId);

    @Modifying
    @Query("DELETE FROM Subscription s WHERE s.subscriber.id = :subscriberId AND s.channel.id = :channelId")
    int deleteBySubscriberAndChannel(@Param("subscriberId") Long subscriberId, @Param("channelId") Long channelId);

    /** Id các kênh mà user đã đăng ký, mới đăng ký trước (API nội bộ cho videoservice). */
    @Query("SELECT s.channel.id FROM Subscription s WHERE s.subscriber.id = :userId ORDER BY s.subscribedAt DESC")
    List<Long> findChannelIds(@Param("userId") Long userId);

    /** Id những người đã đăng ký kênh (API nội bộ: videoservice gửi thông báo NEW_VIDEO). */
    @Query("SELECT s.subscriber.id FROM Subscription s WHERE s.channel.id = :channelId")
    List<Long> findSubscriberIds(@Param("channelId") Long channelId);

    /** Các kênh user đã đăng ký: [id, tên hiển thị, số người đăng ký], mới đăng ký trước. */
    @Query("""
            SELECT c.id, coalesce(nullif(c.displayName, ''), c.username),
                   (SELECT count(s2) FROM Subscription s2 WHERE s2.channel = c)
            FROM Subscription s JOIN s.channel c
            WHERE s.subscriber.id = :userId
            ORDER BY s.subscribedAt DESC
            """)
    List<Object[]> findChannelsOf(@Param("userId") Long userId);
}
