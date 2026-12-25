package com.support_tickets.demo.dto;

import java.util.List;

/** Raw query parameters of {@code GET /ticket/search}, validated by the service. */
public record TicketSearchRequest(
		List<String> status,
		String priority,
		String q,
		String assignee,
		Long projectId,
		int page,
		int size,
		String sort) {
}
