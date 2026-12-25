package com.support_tickets.demo.service;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.exception.EntityNotFoundException;
import com.support_tickets.demo.repository.TicketRepository;

/**
 * The single place that decides who may see a ticket.
 *
 * Two layers: the tenant filter already hides other workspaces' tickets (they load as
 * "not found"), and inside a workspace a requester (USER) only sees tickets they created.
 * Both refusals are 404, never 403, so a requester cannot probe which ticket ids exist.
 */
@Component
public class TicketAccess {

	private final TicketRepository ticketRepository;

	public TicketAccess(TicketRepository ticketRepository) {
		this.ticketRepository = ticketRepository;
	}

	public static boolean isStaff(User user) {
		return user.getRole() == Role.AGENT || user.getRole() == Role.ADMIN;
	}

	public static boolean isCreator(Ticket ticket, User user) {
		return ticket.getCreatedBy() != null && ticket.getCreatedBy().getId().equals(user.getId());
	}

	public Ticket readable(Long ticketId, User caller) {
		Ticket ticket = ticketRepository.findById(ticketId).orElseThrow(() -> notFound(ticketId));
		if (!isStaff(caller) && !isCreator(ticket, caller)) {
			throw notFound(ticketId);
		}
		return ticket;
	}

	public void requireStaff(User caller, String action) {
		if (!isStaff(caller)) {
			throw new AccessDeniedException("Only agents and admins may " + action);
		}
	}

	private EntityNotFoundException notFound(Long ticketId) {
		return new EntityNotFoundException("Ticket " + ticketId + " not found");
	}
}
