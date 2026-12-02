package com.example.videoservice.playlist.entity;

import com.example.videoservice.entity.Video;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** Một video trong playlist. Unique (playlist_id, video_id): một video một lần trong một playlist (B3). */
@Entity
@Table(name = "playlist_item",
        uniqueConstraints = @UniqueConstraint(name = "uk_playlist_item", columnNames = {"playlist_id", "video_id"}),
        indexes = @Index(name = "idx_playlist_item_video", columnList = "video_id"))
@Getter
@Setter
@NoArgsConstructor
public class PlaylistItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime addedAt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "playlist_id", nullable = false)
    private Playlist playlist;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "video_id", nullable = false)
    private Video video;
}
