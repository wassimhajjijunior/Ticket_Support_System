package com.support_tickets.demo.dto;

import java.util.List;

/** Stable JSON shape for paged lists (Spring's PageImpl JSON is not a contract). */
public record PageDto<T>(List<T> content, int page, int size, long totalElements, int totalPages) {

	public static <T> PageDto<T> of(List<T> content, int page, int size, long totalElements) {
		int totalPages = size == 0 ? 0 : (int) ((totalElements + size - 1) / size);
		return new PageDto<>(content, page, size, totalElements, totalPages);
	}
}
