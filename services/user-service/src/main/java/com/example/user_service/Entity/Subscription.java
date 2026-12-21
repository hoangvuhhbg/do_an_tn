package com.example.user_service.Entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Lượt đăng ký kênh: subscriber theo dõi channel, cả hai đều là User.
 * So với ERD có thêm khóa chính id. Unique (subscriber_id, channel_id).
 */
@Entity
@Table(name = "subscriptions",
        uniqueConstraints = @UniqueConstraint(name = "uk_subscription_subscriber_channel",
                columnNames = {"subscriber_id", "channel_id"}),
        indexes = @Index(name = "idx_subscription_channel", columnList = "channel_id"))
@Getter
@Setter
@NoArgsConstructor
public class Subscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Người đăng ký. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "subscriber_id", nullable = false)
    private User subscriber;

    /** Kênh được đăng ký (cũng là một User). */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "channel_id", nullable = false)
    private User channel;

    @CreationTimestamp
    @Column(name = "subscribed_at", nullable = false, updatable = false)
    private LocalDateTime subscribedAt;

    public Subscription(User subscriber, User channel) {
        this.subscriber = subscriber;
        this.channel = channel;
    }
}
