package com.support_tickets.demo.entity;

public enum CommentVisibility {
	PUBLIC,
	INTERNAL;

	public static CommentVisibility from(String raw) {
		if (raw == null || raw.isBlank()) {
			return PUBLIC;
		}
		try {
			return valueOf(raw.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException(
					"Invalid visibility '" + raw + "'. Allowed: PUBLIC, INTERNAL");
		}
	}
}
