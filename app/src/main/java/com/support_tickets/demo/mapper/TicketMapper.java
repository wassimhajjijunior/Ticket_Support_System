package com.support_tickets.demo.mapper;

import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.support_tickets.demo.dto.TicketDetailDto;
import com.support_tickets.demo.dto.VisibilitySummaryDto;
import com.support_tickets.demo.entity.Comment;
import com.support_tickets.demo.entity.CommentVisibility;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.SlaState;
import com.support_tickets.demo.entity.Status;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.service.SlaCalculator;

@Component
public class TicketMapper {

	private final SlaCalculator slaCalculator;

	public TicketMapper(SlaCalculator slaCalculator) {
		this.slaCalculator = slaCalculator;
	}

	public TicketDetailDto toDto(Ticket ticket) {
		return toDto(ticket, null);
	}

	public TicketDetailDto toDto(Ticket ticket, Integer rating) {
		if (ticket == null) {
			return null;
		}

		Project project = ticket.getProject();
		User createdBy = ticket.getCreatedBy();
		User assignedTo = ticket.getAssignedTo();

		long publicComments = 0;
		long internalNotes = 0;
		List<Comment> comments = ticket.getComments();
		if (comments != null) {
			for (Comment comment : comments) {
				if (comment.getVisibility() == CommentVisibility.INTERNAL) {
					internalNotes++;
				} else {
					publicComments++;
				}
			}
		}

		TicketDetailDto dto = new TicketDetailDto();
		dto.setId(ticket.getId());
		dto.setTitle(ticket.getTitle());
		dto.setDescription(ticket.getDescription());
		dto.setStatus(ticket.getStatus() != null ? ticket.getStatus().name() : Status.OPEN.name());
		dto.setPriority(ticket.getPriority());
		dto.setProjectId(project != null ? project.getId() : null);
		dto.setProjectName(project != null ? project.getName() : null);
		dto.setCreatedById(createdBy != null ? createdBy.getId() : null);
		dto.setCreatedByName(createdBy != null ? createdBy.getUsername() : null);
		dto.setAssignedToId(assignedTo != null ? assignedTo.getId() : null);
		dto.setAssignedToName(assignedTo != null ? assignedTo.getUsername() : null);
		dto.setCommentCount(publicComments + internalNotes);
		dto.setCreatedAt(ticket.getCreatedAt());
		dto.setUpdatedAt(ticket.getUpdatedAt());

		dto.setFirstResponseDueAt(ticket.getFirstResponseDueAt());
		dto.setResolutionDueAt(ticket.getResolutionDueAt());
		dto.setFirstRespondedAt(ticket.getFirstRespondedAt());
		dto.setResolvedAt(ticket.getResolvedAt());
		dto.setReopenedCount(ticket.getReopenedCount());
		dto.setArchived(ticket.isArchived());
		dto.setRating(rating);
		dto.setVisibilitySummary(new VisibilitySummaryDto(publicComments, internalNotes));

		java.time.LocalDateTime now = java.time.LocalDateTime.now();
		SlaState firstResponseState = slaCalculator.compute(
				ticket.getFirstResponseDueAt(), ticket.getFirstRespondedAt(), ticket.getCreatedAt(), now);
		SlaState resolutionState = slaCalculator.compute(
				ticket.getResolutionDueAt(), ticket.getResolvedAt(), ticket.getCreatedAt(), now);
		dto.setFirstResponseSlaState(firstResponseState != null ? firstResponseState.name() : null);
		dto.setSlaState(resolutionState != null ? resolutionState.name() : null);

		return dto;
	}

	public List<TicketDetailDto> toDtoList(List<Ticket> tickets, Map<Long, Integer> ratings) {
		if (tickets == null || tickets.isEmpty()) {
			return List.of();
		}
		return tickets.stream()
				.map(ticket -> toDto(ticket, ratings != null ? ratings.get(ticket.getId()) : null))
				.toList();
	}
}
