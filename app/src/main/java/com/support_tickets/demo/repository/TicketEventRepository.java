package com.support_tickets.demo.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.support_tickets.demo.entity.TicketEvent;

@Repository
public interface TicketEventRepository extends JpaRepository<TicketEvent, Long> {

	List<TicketEvent> findByTicketIdOrderByCreatedAtAscIdAsc(Long ticketId);

	void deleteByTicketId(Long ticketId);
}
