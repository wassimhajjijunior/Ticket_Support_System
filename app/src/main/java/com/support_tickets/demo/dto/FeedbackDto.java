package com.support_tickets.demo.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class FeedbackDto {
	private Long id;
	private Long ticketId;
	private Integer rating;
	private String comment;
	private Long createdById;
	private String createdByName;
	private LocalDateTime createdAt;
}
