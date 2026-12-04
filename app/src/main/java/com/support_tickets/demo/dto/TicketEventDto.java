package com.support_tickets.demo.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class TicketEventDto {
	private Long id;
	private Long ticketId;
	private String eventType;
	private Long actorId;
	private String actorName;
	private String fromValue;
	private String toValue;
	private String metadata;
	private LocalDateTime createdAt;
}
