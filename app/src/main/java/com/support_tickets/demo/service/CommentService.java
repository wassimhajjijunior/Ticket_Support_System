package com.support_tickets.demo.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.support_tickets.demo.dto.CommentCreateDto;
import com.support_tickets.demo.dto.CommentDto;
import com.support_tickets.demo.entity.Comment;
import com.support_tickets.demo.entity.CommentVisibility;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.entity.TicketEventType;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.exception.BadRequestException;
import com.support_tickets.demo.exception.EntityNotFoundException;
import com.support_tickets.demo.mapper.CommentMapper;
import com.support_tickets.demo.repository.CommentRepository;
import com.support_tickets.demo.repository.TicketRepository;
import com.support_tickets.demo.security.SecurityUtil;

@Service
public class CommentService {

	private final CommentRepository commentRepository;
	private final TicketRepository ticketRepository;
	private final CommentMapper commentMapper;
	private final SecurityUtil securityUtil;
	private final TicketEventService ticketEventService;

	public CommentService(CommentRepository commentRepository,
			TicketRepository ticketRepository,
			CommentMapper commentMapper,
			SecurityUtil securityUtil,
			TicketEventService ticketEventService) {
		this.commentRepository = commentRepository;
		this.ticketRepository = ticketRepository;
		this.commentMapper = commentMapper;
		this.securityUtil = securityUtil;
		this.ticketEventService = ticketEventService;
	}

	@Transactional(readOnly = true)
	public List<CommentDto> listForTicket(Long ticketId) {
		Ticket ticket = ticketRepository.findById(ticketId)
				.orElseThrow(() -> new EntityNotFoundException("Ticket " + ticketId + " not found"));
		User caller = securityUtil.getCurrentUser();

		boolean hideInternal = caller.getRole() == Role.USER
				|| (ticket.getCreatedBy() != null && ticket.getCreatedBy().getId().equals(caller.getId()));

		return commentRepository.findByTicketIdOrderByCreatedAtAsc(ticketId)
				.stream()
				.filter(comment -> !(hideInternal && comment.getVisibility() == CommentVisibility.INTERNAL))
				.map(commentMapper::toDto)
				.toList();
	}

	@Transactional
	public CommentDto addComment(Long ticketId, CommentCreateDto dto) {
		Ticket ticket = ticketRepository.findById(ticketId)
				.orElseThrow(() -> new EntityNotFoundException("Ticket " + ticketId + " not found"));
		User author = securityUtil.getCurrentUser();

		String content = dto.getContent() != null ? dto.getContent().trim() : "";
		if (content.isEmpty()) {
			throw new BadRequestException("content must not be blank");
		}

		CommentVisibility visibility;
		try {
			visibility = CommentVisibility.from(dto.getVisibility());
		} catch (IllegalArgumentException ex) {
			throw new BadRequestException(ex.getMessage());
		}

		if (visibility == CommentVisibility.INTERNAL && author.getRole() == Role.USER) {
			throw new AccessDeniedException("Only agents and admins may post INTERNAL comments");
		}

		Comment comment = Comment.builder()
				.content(content)
				.ticket(ticket)
				.author(author)
				.visibility(visibility)
				.build();
		Comment saved = commentRepository.saveAndFlush(comment);

		boolean responder = author.getRole() == Role.AGENT || author.getRole() == Role.ADMIN;
		if (responder && visibility == CommentVisibility.PUBLIC && ticket.getFirstRespondedAt() == null) {
			ticket.setFirstRespondedAt(LocalDateTime.now());
			ticketRepository.saveAndFlush(ticket);
		}

		ticketEventService.record(saved.getTicket(), TicketEventType.COMMENT_ADDED, author, null, null,
				"{\"visibility\":\"" + visibility.name() + "\"}");

		return commentMapper.toDto(saved);
	}
}
