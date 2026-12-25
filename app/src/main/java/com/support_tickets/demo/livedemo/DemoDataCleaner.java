package com.support_tickets.demo.livedemo;

import java.util.Collection;
import java.util.List;

import org.springframework.stereotype.Repository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

/**
 * Bulk deletes for the demo reset. Each statement names the workspace explicitly even though
 * the reset already runs as that workspace: two independent fences around a destructive job.
 */
@Repository
class DemoDataCleaner {

	/** Children before parents, so no foreign key is ever violated. Users are never deleted. */
	private static final List<String> ACTIVITY_IN_DELETE_ORDER = List.of(
			"TicketFeedback", "TicketEvent", "Comment", "Ticket", "Project", "SlaPolicy");

	@PersistenceContext
	private EntityManager entityManager;

	long countTicketsNotCreatedBy(Long organizationId, Collection<String> usernames) {
		return entityManager.createQuery("select count(t) from Ticket t "
				+ "where t.organizationId = :organizationId and t.createdBy.username not in :usernames", Long.class)
				.setParameter("organizationId", organizationId)
				.setParameter("usernames", usernames)
				.getSingleResult();
	}

	void deleteActivity(Long organizationId) {
		for (String entity : ACTIVITY_IN_DELETE_ORDER) {
			entityManager.createQuery("delete from " + entity + " e where e.organizationId = :organizationId")
					.setParameter("organizationId", organizationId)
					.executeUpdate();
		}
		entityManager.clear();
	}
}
