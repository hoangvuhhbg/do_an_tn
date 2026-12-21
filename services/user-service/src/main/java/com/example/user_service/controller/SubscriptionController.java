package com.example.user_service.controller;

import com.example.user_service.Entity.User;
import com.example.user_service.dto.ChannelDTO;
import com.example.user_service.repository.UserRepository;
import com.example.user_service.service.SubscriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

/** API đăng ký kênh. /subscriptions cần JWT, còn xem thông tin kênh thì khách cũng xem được. */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class SubscriptionController {

    private final SubscriptionService subscriptionService;
    private final UserRepository userRepository;

    @PostMapping("/subscriptions/{channelId}")
    public ChannelDTO subscribe(@PathVariable Long channelId) {
        return subscriptionService.subscribe(requireUserId(), channelId);
    }

    @DeleteMapping("/subscriptions/{channelId}")
    public ChannelDTO unsubscribe(@PathVariable Long channelId) {
        return subscriptionService.unsubscribe(requireUserId(), channelId);
    }

    @GetMapping("/subscriptions")
    public List<ChannelDTO> myChannels() {
        return subscriptionService.getMyChannels(requireUserId());
    }

    @GetMapping("/channels/{channelId}")
    public ChannelDTO channel(@PathVariable Long channelId) {
        return subscriptionService.getChannel(channelId, currentUserId());
    }

    /** Principal chỉ có username nên phải tra bảng users để lấy id. */
    private Optional<Long> currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return Optional.empty();
        }
        return Optional.ofNullable(userRepository.findByUsername(auth.getName())).map(User::getId);
    }

    private Long requireUserId() {
        return currentUserId().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
