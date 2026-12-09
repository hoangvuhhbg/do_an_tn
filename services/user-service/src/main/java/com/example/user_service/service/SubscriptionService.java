package com.example.user_service.service;

import com.example.user_service.Entity.Subscription;
import com.example.user_service.Entity.User;
import com.example.user_service.dto.ChannelDTO;
import com.example.user_service.repository.SubscriptionRepository;
import com.example.user_service.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

/** Nghiệp vụ đăng ký kênh (quyết định F1–F3). */
@Service
@RequiredArgsConstructor
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;

    /** Đăng ký kênh. Đã đăng ký rồi thì giữ nguyên (không lỗi), để bấm hai lần không sinh 409. */
    @Transactional
    public ChannelDTO subscribe(Long subscriberId, Long channelId) {
        if (subscriberId.equals(channelId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự đăng ký kênh của chính mình");
        }
        User channel = requireChannel(channelId);
        if (!subscriptionRepository.existsBySubscriberIdAndChannelId(subscriberId, channelId)) {
            try {
                subscriptionRepository.saveAndFlush(
                        new Subscription(userRepository.getReferenceById(subscriberId), channel));
            } catch (DataIntegrityViolationException e) {
                // Hai request đăng ký cùng lúc: request kia đã chèn trước, coi như đã đăng ký
            }
        }
        return toDTO(channel, true);
    }

    @Transactional
    public ChannelDTO unsubscribe(Long subscriberId, Long channelId) {
        User channel = requireChannel(channelId);
        subscriptionRepository.deleteBySubscriberAndChannel(subscriberId, channelId);
        return toDTO(channel, false);
    }

    /** Thông tin kênh; viewerId rỗng (khách) → subscribed = false. */
    @Transactional(readOnly = true)
    public ChannelDTO getChannel(Long channelId, Optional<Long> viewerId) {
        User channel = requireChannel(channelId);
        boolean subscribed = viewerId
                .map(v -> subscriptionRepository.existsBySubscriberIdAndChannelId(v, channelId))
                .orElse(false);
        return toDTO(channel, subscribed);
    }

    @Transactional(readOnly = true)
    public List<ChannelDTO> getMyChannels(Long userId) {
        return subscriptionRepository.findChannelsOf(userId).stream()
                .map(r -> new ChannelDTO((Long) r[0], (String) r[1], ((Number) r[2]).longValue(), true))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Long> getChannelIds(Long userId) {
        return subscriptionRepository.findChannelIds(userId);
    }

    @Transactional(readOnly = true)
    public List<Long> getSubscriberIds(Long channelId) {
        return subscriptionRepository.findSubscriberIds(channelId);
    }

    private User requireChannel(Long channelId) {
        return userRepository.findById(channelId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy kênh: " + channelId));
    }

    private ChannelDTO toDTO(User channel, boolean subscribed) {
        String name = channel.getDisplayName() == null || channel.getDisplayName().isBlank()
                ? channel.getUsername() : channel.getDisplayName();
        return new ChannelDTO(channel.getId(), name, subscriptionRepository.countByChannelId(channel.getId()), subscribed);
    }
}
