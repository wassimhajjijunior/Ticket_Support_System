package com.support_tickets.demo.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.support_tickets.demo.entity.TicketFeedback;

@Repository
public interface TicketFeedbackRepository extends JpaRepository<TicketFeedback, Long> {

	boolean existsByTicketId(Long ticketId);

	@Query("select f.rating from TicketFeedback f where f.ticket.id = :ticketId")
	Optional<Integer> findRatingByTicketId(@Param("ticketId") Long ticketId);

	@Query("select f.ticket.id, f.rating from TicketFeedback f where f.ticket.id in :ticketIds")
	List<Object[]> findRatingsByTicketIds(@Param("ticketIds") List<Long> ticketIds);

	@Query("select avg(f.rating), count(f) from TicketFeedback f")
	Object[] averageRating();

	long countByTicketId(Long ticketId);

	void deleteByTicketId(Long ticketId);
}
