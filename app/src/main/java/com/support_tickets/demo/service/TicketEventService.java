package com.support_tickets.demo.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.entity.TicketEvent;
import com.support_tickets.demo.entity.TicketEventType;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.TicketEventRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class TicketEventService {

	private final TicketEventRepository ticketEventRepository;

	@Transactional
	public void record(Ticket ticket, TicketEventType type, User actor, String fromValue, String toValue,
			String metadata) {
		ticketEventRepository.save(TicketEvent.builder()
				.ticket(ticket)
				.eventType(type)
				.actor(actor)
				.fromValue(fromValue)
				.toValue(toValue)
				.metadata(metadata)
				.build());
	}
}
