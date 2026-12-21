package com.example.user_service.service;

import com.example.user_service.Entity.Subscription;
import com.example.user_service.Entity.Role;
import com.example.user_service.Entity.User;
import com.example.user_service.dto.ChannelDTO;
import com.example.user_service.repository.SubscriptionRepository;
import com.example.user_service.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

/** Nghiệp vụ đăng ký kênh. */
@Service
@RequiredArgsConstructor
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;

    /** Đăng ký rồi thì giữ nguyên, bấm hai lần không báo lỗi. */
    @Transactional
    public ChannelDTO subscribe(Long subscriberId, Long channelId) {
        if (subscriberId.equals(channelId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot subscribe to your own channel");
        }
        User channel = requireChannel(channelId);
        // ON CONFLICT DO NOTHING: hai request song song cũng không lỗi 500
        subscriptionRepository.insertIgnoreDuplicate(subscriberId, channelId);
        return toDTO(channel, true);
    }

    @Transactional
    public ChannelDTO unsubscribe(Long subscriberId, Long channelId) {
        User channel = requireChannel(channelId);
        subscriptionRepository.deleteBySubscriberAndChannel(subscriberId, channelId);
        return toDTO(channel, false);
    }

    /** viewerId rỗng là khách, subscribed = false. */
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
        // ADMIN không phải kênh, trả như không tồn tại để không lộ username
        return userRepository.findById(channelId)
                .filter(u -> u.getRole() != Role.ADMIN)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Channel not found: " + channelId));
    }

    private ChannelDTO toDTO(User channel, boolean subscribed) {
        String name = channel.getDisplayName() == null || channel.getDisplayName().isBlank()
                ? channel.getUsername() : channel.getDisplayName();
        return new ChannelDTO(channel.getId(), name, subscriptionRepository.countByChannelId(channel.getId()), subscribed);
    }
}
