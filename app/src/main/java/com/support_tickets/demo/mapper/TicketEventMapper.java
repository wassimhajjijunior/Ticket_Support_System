package com.support_tickets.demo.mapper;

import org.springframework.stereotype.Component;

import com.support_tickets.demo.dto.TicketEventDto;
import com.support_tickets.demo.entity.TicketEvent;

@Component
public class TicketEventMapper {

	public TicketEventDto toDto(TicketEvent event) {
		if (event == null) {
			return null;
		}
		return new TicketEventDto(
				event.getId(),
				event.getTicket() != null ? event.getTicket().getId() : null,
				event.getEventType() != null ? event.getEventType().name() : null,
				event.getActor() != null ? event.getActor().getId() : null,
				event.getActor() != null ? event.getActor().getUsername() : null,
				event.getFromValue(),
				event.getToValue(),
				event.getMetadata(),
				event.getCreatedAt());
	}
}
