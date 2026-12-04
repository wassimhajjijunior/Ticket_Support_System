package com.support_tickets.demo.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.support_tickets.demo.entity.Comment;

@Repository
public interface CommentRepository extends JpaRepository<Comment, Long> {

	List<Comment> findByTicketIdOrderByCreatedAtAsc(Long ticketId);

	long countByTicketId(Long ticketId);

	void deleteByTicketId(Long ticketId);
}
