package com.support_tickets.demo.repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.stereotype.Repository;

import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.Ticket;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Order;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

/**
 * Server-side filtering, sorting and paging for the staff queue. Criteria API rather than
 * Specifications because priority is stored as text, so ordering by it needs a CASE
 * expression. The workspace filter is added by Hibernate (@TenantId) to both queries.
 */
@Repository
public class TicketSearchRepository {

	private static final Pattern TICKET_NUMBER = Pattern.compile("#?(\\d{1,18})");
	private static final char LIKE_ESCAPE = '\\';

	@PersistenceContext
	private EntityManager entityManager;

	public record Result(List<Ticket> tickets, long total) {
	}

	public Result search(TicketSearchQuery query) {
		CriteriaBuilder cb = entityManager.getCriteriaBuilder();

		CriteriaQuery<Long> countQuery = cb.createQuery(Long.class);
		Root<Ticket> countRoot = countQuery.from(Ticket.class);
		countQuery.select(cb.count(countRoot)).where(predicates(cb, countRoot, query));
		long total = entityManager.createQuery(countQuery).getSingleResult();
		if (total == 0 || (long) query.page() * query.size() >= total) {
			return new Result(List.of(), total);
		}

		CriteriaQuery<Ticket> dataQuery = cb.createQuery(Ticket.class);
		Root<Ticket> root = dataQuery.from(Ticket.class);
		root.fetch("project", JoinType.LEFT);
		root.fetch("createdBy", JoinType.LEFT);
		root.fetch("assignedTo", JoinType.LEFT);
		dataQuery.select(root)
				.where(predicates(cb, root, query))
				.orderBy(sortOrder(cb, root, query), cb.desc(root.get("id")));

		List<Ticket> tickets = entityManager.createQuery(dataQuery)
				.setFirstResult(query.page() * query.size())
				.setMaxResults(query.size())
				.getResultList();
		return new Result(tickets, total);
	}

	private Predicate[] predicates(CriteriaBuilder cb, Root<Ticket> root, TicketSearchQuery query) {
		List<Predicate> predicates = new ArrayList<>();
		predicates.add(cb.isFalse(root.get("archived")));

		if (!query.statuses().isEmpty()) {
			predicates.add(root.get("status").in(query.statuses()));
		}
		if (query.priority() != null) {
			predicates.add(cb.equal(root.get("priority"), query.priority().name()));
		}
		if (query.projectId() != null) {
			predicates.add(cb.equal(root.get("project").get("id"), query.projectId()));
		}
		switch (query.assignee()) {
			case ME, USER -> predicates.add(cb.equal(root.get("assignedTo").get("id"), query.assigneeId()));
			case NONE -> predicates.add(cb.isNull(root.get("assignedTo")));
			case ANY -> {
			}
		}
		if (query.text() != null) {
			predicates.add(textMatches(cb, root, query.text()));
		}
		return predicates.toArray(Predicate[]::new);
	}

	/** Case-insensitive substring of title or description; "42" or "#42" also matches ticket 42. */
	private Predicate textMatches(CriteriaBuilder cb, Root<Ticket> root, String text) {
		String pattern = "%" + escapeLike(text.toLowerCase(Locale.ROOT)) + "%";
		List<Predicate> alternatives = new ArrayList<>();
		alternatives.add(cb.like(cb.lower(root.<String>get("title")), pattern, LIKE_ESCAPE));
		// description is a @Lob (CLOB); Hibernate only accepts lower() on a string-typed expression.
		alternatives.add(cb.like(cb.lower(root.get("description").as(String.class)), pattern, LIKE_ESCAPE));
		var number = TICKET_NUMBER.matcher(text);
		if (number.matches()) {
			alternatives.add(cb.equal(root.get("id"), Long.valueOf(number.group(1))));
		}
		return cb.or(alternatives.toArray(Predicate[]::new));
	}

	private Order sortOrder(CriteriaBuilder cb, Root<Ticket> root, TicketSearchQuery query) {
		Expression<?> key = switch (query.sort()) {
			case CREATED_AT -> root.get("createdAt");
			case UPDATED_AT -> root.get("updatedAt");
			case DUE_AT -> root.get("resolutionDueAt");
			case PRIORITY -> priorityRank(cb, root);
		};
		return query.ascending() ? cb.asc(key) : cb.desc(key);
	}

	private Expression<Integer> priorityRank(CriteriaBuilder cb, Root<Ticket> root) {
		CriteriaBuilder.SimpleCase<String, Integer> rank = cb.selectCase(root.<String>get("priority"));
		for (Priority priority : Priority.values()) {
			rank = rank.when(priority.name(), priority.ordinal());
		}
		return rank.otherwise(-1);
	}

	private static String escapeLike(String raw) {
		return raw.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
	}
}
