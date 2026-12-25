package com.support_tickets.demo.repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import com.support_tickets.demo.dto.TicketSearchRequest;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.Status;
import com.support_tickets.demo.exception.BadRequestException;

/** A validated ticket search. Built only through {@link #from}, so the repository never sees raw input. */
public record TicketSearchQuery(
		List<Status> statuses,
		Priority priority,
		String text,
		Assignee assignee,
		Long assigneeId,
		Long projectId,
		int page,
		int size,
		SortField sort,
		boolean ascending) {

	public static final int MAX_PAGE_SIZE = 100;
	public static final int MAX_TEXT_LENGTH = 200;

	public enum Assignee {
		ANY, ME, NONE, USER
	}

	public enum SortField {
		CREATED_AT("createdAt"), UPDATED_AT("updatedAt"), PRIORITY("priority"), DUE_AT("dueAt");

		private final String param;

		SortField(String param) {
			this.param = param;
		}

		static SortField fromParam(String raw) {
			for (SortField field : values()) {
				if (field.param.equalsIgnoreCase(raw)) {
					return field;
				}
			}
			throw new BadRequestException("Invalid sort field '" + raw
					+ "'. Allowed: createdAt, updatedAt, priority, dueAt");
		}
	}

	public static TicketSearchQuery from(TicketSearchRequest request, Long callerId) {
		if (request.page() < 0) {
			throw new BadRequestException("page must be 0 or more");
		}
		if (request.size() < 1 || request.size() > MAX_PAGE_SIZE) {
			throw new BadRequestException("size must be between 1 and " + MAX_PAGE_SIZE);
		}

		List<Status> statuses = new ArrayList<>();
		if (request.status() != null) {
			for (String raw : request.status()) {
				if (raw != null && !raw.isBlank()) {
					statuses.add(parseStatus(raw));
				}
			}
		}

		Priority priority = null;
		if (request.priority() != null && !request.priority().isBlank()) {
			try {
				priority = Priority.from(request.priority());
			} catch (IllegalArgumentException ex) {
				throw new BadRequestException(ex.getMessage());
			}
		}

		String text = request.q() == null ? null : request.q().trim();
		if (text != null && text.isEmpty()) {
			text = null;
		}
		if (text != null && text.length() > MAX_TEXT_LENGTH) {
			throw new BadRequestException("q must be at most " + MAX_TEXT_LENGTH + " characters");
		}

		Assignee assignee = Assignee.ANY;
		Long assigneeId = null;
		String rawAssignee = request.assignee() == null ? "" : request.assignee().trim().toLowerCase(Locale.ROOT);
		switch (rawAssignee) {
			case "", "any" -> assignee = Assignee.ANY;
			case "me" -> {
				assignee = Assignee.ME;
				assigneeId = callerId;
			}
			case "none" -> assignee = Assignee.NONE;
			default -> {
				try {
					assigneeId = Long.valueOf(rawAssignee);
					assignee = Assignee.USER;
				} catch (NumberFormatException ex) {
					throw new BadRequestException("assignee must be 'me', 'none' or a user id");
				}
			}
		}

		String rawSort = request.sort() == null || request.sort().isBlank() ? "createdAt,desc" : request.sort();
		String[] sortParts = rawSort.split(",", -1);
		if (sortParts.length > 2) {
			throw new BadRequestException("sort must look like 'field' or 'field,asc|desc'");
		}
		SortField sort = SortField.fromParam(sortParts[0].trim());
		boolean ascending;
		String direction = sortParts.length == 2 ? sortParts[1].trim().toLowerCase(Locale.ROOT) : "desc";
		switch (direction) {
			case "asc" -> ascending = true;
			case "desc" -> ascending = false;
			default -> throw new BadRequestException("sort direction must be asc or desc");
		}

		return new TicketSearchQuery(List.copyOf(statuses), priority, text, assignee, assigneeId,
				request.projectId(), request.page(), request.size(), sort, ascending);
	}

	private static Status parseStatus(String raw) {
		try {
			return Status.valueOf(raw.trim().toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new BadRequestException("Invalid status '" + raw + "'. Allowed: PENDING, OPEN, EXECUTED, FINISHED");
		}
	}
}
