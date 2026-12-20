package com.example.videoservice.repository;

import com.example.videoservice.entity.Comment;
import org.springframework.beans.PropertyValues;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CommentRepository extends JpaRepository<Comment, Long> {

    List<Comment> findByParentId(Long parentId);

    List<Comment> findByVideoIdOrderByCreatedAtAsc(String videoId);
}
