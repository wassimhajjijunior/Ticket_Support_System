package com.support_tickets.demo.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.entity.User;

@Repository
public interface TicketRepository extends JpaRepository<Ticket, Long> {

	@Override
	@EntityGraph(attributePaths = { "project", "createdBy", "assignedTo" })
	Optional<Ticket> findById(Long id);

	@EntityGraph(attributePaths = { "project", "createdBy", "assignedTo" })
	List<Ticket> findAllByArchivedFalse();

	@EntityGraph(attributePaths = { "project", "createdBy", "assignedTo" })
	@Query("select t from Ticket t where t.archived = false "
			+ "and (t.createdBy = :user or t.assignedTo = :user)")
	List<Ticket> findActiveForUser(@Param("user") User user);

	@EntityGraph(attributePaths = { "project", "createdBy", "assignedTo" })
	@Query("select t from Ticket t where t.archived = false and t.assignedTo = :user "
			+ "order by t.resolutionDueAt asc nulls last, t.id asc")
	List<Ticket> findQueueFor(@Param("user") User user);

	long countByAssignedTo(User assignedTo);

	long countByArchivedFalse();

	@Query("select count(t) from Ticket t where t.archived = false and t.assignedTo is null")
	long countUnassigned();

	@Query("select t.status, count(t) from Ticket t where t.archived = false group by t.status")
	List<Object[]> countGroupByStatus();

	@Query("select t.priority, count(t) from Ticket t where t.archived = false group by t.priority")
	List<Object[]> countGroupByPriority();

	@Query("select count(t) from Ticket t where t.archived = false and t.assignedTo = :user "
			+ "and t.status <> com.support_tickets.demo.entity.Status.FINISHED")
	long countOpenForUser(@Param("user") User user);

	@Query("select count(t) from Ticket t where t.archived = false "
			+ "and t.createdAt >= :start and t.createdAt < :end")
	long countCreatedBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

	@Query("select count(t) from Ticket t where t.archived = false "
			+ "and t.status = com.support_tickets.demo.entity.Status.FINISHED "
			+ "and t.updatedAt >= :start and t.updatedAt < :end")
	long countClosedBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

	@Query("select t.assignedTo.id, count(t) from Ticket t where t.archived = false "
			+ "and t.assignedTo is not null "
			+ "and t.status <> com.support_tickets.demo.entity.Status.FINISHED "
			+ "group by t.assignedTo.id")
	List<Object[]> countOpenPerAgent();

	@Query("select count(t) from Ticket t where t.archived = false "
			+ "and t.status <> com.support_tickets.demo.entity.Status.FINISHED "
			+ "and t.createdAt >= :start and t.createdAt < :end")
	long countOpenBacklogBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

	@Query("select t.priority, count(t) from Ticket t where t.archived = false "
			+ "and t.resolutionDueAt is not null group by t.priority")
	List<Object[]> countResolutionTargetsByPriority();

	@Query("select t.priority, count(t) from Ticket t where t.archived = false "
			+ "and t.resolutionDueAt is not null and t.resolvedAt is not null "
			+ "and t.resolvedAt <= t.resolutionDueAt group by t.priority")
	List<Object[]> countResolutionMetByPriority();

	@Query("select t.priority, count(t) from Ticket t where t.archived = false "
			+ "and t.resolutionDueAt is not null and t.resolvedAt is null "
			+ "and t.resolutionDueAt >= :now group by t.priority")
	List<Object[]> countResolutionOpenOnTimeByPriority(@Param("now") LocalDateTime now);

	@Query("select t.createdAt, t.firstRespondedAt from Ticket t where t.archived = false "
			+ "and t.firstRespondedAt is not null")
	List<Object[]> firstResponsePairs();

	@Query("select t.createdAt, t.resolvedAt from Ticket t where t.archived = false "
			+ "and t.resolvedAt is not null")
	List<Object[]> resolutionPairs();
}
