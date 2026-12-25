package com.support_tickets.demo.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.support_tickets.demo.dto.DailyCountDto;
import com.support_tickets.demo.dto.FeedbackCreateDto;
import com.support_tickets.demo.dto.FeedbackDto;
import com.support_tickets.demo.dto.FormTicketDto;
import com.support_tickets.demo.dto.PageDto;
import com.support_tickets.demo.dto.ReopenTicketDto;
import com.support_tickets.demo.dto.StatsDto;
import com.support_tickets.demo.dto.TicketDetailDto;
import com.support_tickets.demo.dto.TicketEventDto;
import com.support_tickets.demo.dto.TicketSearchRequest;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.Status;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.entity.TicketEventType;
import com.support_tickets.demo.entity.TicketFeedback;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.exception.BadRequestException;
import com.support_tickets.demo.exception.DuplicateResourceException;
import com.support_tickets.demo.exception.EntityNotFoundException;
import com.support_tickets.demo.mapper.TicketEventMapper;
import com.support_tickets.demo.mapper.TicketFormMapper;
import com.support_tickets.demo.mapper.TicketMapper;
import com.support_tickets.demo.repository.ProjectRepository;
import com.support_tickets.demo.repository.TicketEventRepository;
import com.support_tickets.demo.repository.TicketSearchQuery;
import com.support_tickets.demo.repository.TicketSearchRepository;
import com.support_tickets.demo.repository.TicketFeedbackRepository;
import com.support_tickets.demo.repository.TicketRepository;
import com.support_tickets.demo.repository.UserRepository;
import com.support_tickets.demo.livedemo.DemoGuard;
import com.support_tickets.demo.security.SecurityUtil;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class TicketService implements TicketServiceInt {

	private static final List<Status> STATUS_ORDER = List.of(
			Status.PENDING, Status.OPEN, Status.EXECUTED, Status.FINISHED);

	private final TicketRepository ticketRepository;
	private final TicketFormMapper ticketFormMapper;
	private final SecurityUtil securityUtil;
	private final TicketMapper ticketMapper;
	private final UserRepository userRepository;
	private final ProjectRepository projectRepository;
	private final SlaService slaService;
	private final TicketEventService ticketEventService;
	private final TicketEventMapper ticketEventMapper;
	private final TicketEventRepository ticketEventRepository;
	private final TicketFeedbackRepository ticketFeedbackRepository;
	private final TicketAccess ticketAccess;
	private final DemoGuard demoGuard;
	private final TicketSearchRepository ticketSearchRepository;

	@Override
	@Transactional
	public TicketDetailDto createTicket(FormTicketDto formdto) {
		User currentUser = securityUtil.getCurrentUser();

		Ticket ticket = ticketFormMapper.toEntity(formdto, currentUser);
		ticket.setCreatedAt(LocalDateTime.now());
		slaService.applyPolicy(ticket, Priority.from(ticket.getPriority()));
		ticket.setAssignedTo(selectLeastBusyAgent());

		Ticket savedTicket = ticketRepository.saveAndFlush(ticket);
		ticketEventService.record(savedTicket, TicketEventType.CREATED, currentUser, null,
				savedTicket.getStatus().name(), null);
		if (savedTicket.getAssignedTo() != null) {
			ticketEventService.record(savedTicket, TicketEventType.ASSIGNED, currentUser, null,
					savedTicket.getAssignedTo().getUsername(), null);
		}
		return ticketMapper.toDto(savedTicket, null);
	}

	@Override
	@Transactional(readOnly = true)
	public List<TicketDetailDto> getAllTickets() {
		List<Ticket> tickets = ticketRepository.findAllByArchivedFalse();
		return ticketMapper.toDtoList(tickets, ratingsFor(tickets));
	}

	@Override
	@Transactional(readOnly = true)
	public List<TicketDetailDto> getMyTickets() {
		User currentUser = securityUtil.getCurrentUser();
		List<Ticket> tickets = ticketRepository.findActiveForUser(currentUser);
		return ticketMapper.toDtoList(tickets, ratingsFor(tickets));
	}

	@Transactional(readOnly = true)
	public List<TicketDetailDto> getMyQueue() {
		User currentUser = securityUtil.getCurrentUser();
		List<Ticket> tickets = ticketRepository.findQueueFor(currentUser);
		return ticketMapper.toDtoList(tickets, ratingsFor(tickets));
	}

	@Transactional(readOnly = true)
	public PageDto<TicketDetailDto> searchTickets(TicketSearchRequest request) {
		User caller = securityUtil.getCurrentUser();
		ticketAccess.requireStaff(caller, "search the ticket queue");
		TicketSearchQuery query = TicketSearchQuery.from(request, caller.getId());
		TicketSearchRepository.Result result = ticketSearchRepository.search(query);
		List<TicketDetailDto> content = ticketMapper.toDtoList(result.tickets(), ratingsFor(result.tickets()));
		return PageDto.of(content, query.page(), query.size(), result.total());
	}

	@Override
	@Transactional(readOnly = true)
	public TicketDetailDto getTicketById(Long id) {
		Ticket ticket = ticketAccess.readable(id, securityUtil.getCurrentUser());
		return ticketMapper.toDto(ticket, ratingFor(id));
	}

	@Override
	@Transactional
	public TicketDetailDto updateTicket(Long id, FormTicketDto dto) {
		Ticket ticket = ticketAccess.readable(id, securityUtil.getCurrentUser());

		Project project = dto.getProjectId() != null
				? projectRepository.findById(dto.getProjectId())
						.orElseThrow(() -> new EntityNotFoundException("Project " + dto.getProjectId() + " not found"))
				: ticket.getProject();

		ticket.setTitle(dto.getTitle());
		ticket.setDescription(dto.getDescription());
		ticket.setPriority(Priority.from(dto.getPriority()).name());
		ticket.setProject(project);

		Ticket savedTicket = ticketRepository.saveAndFlush(ticket);
		return ticketMapper.toDto(savedTicket, ratingFor(id));
	}

	@Transactional
	public TicketDetailDto updateStatus(Long id, String rawStatus) {
		User caller = securityUtil.getCurrentUser();
		Ticket ticket = ticketAccess.readable(id, caller);
		ticketAccess.requireStaff(caller, "change a ticket's status");
		Status previous = ticket.getStatus();
		Status next = parseStatus(rawStatus);

		if (next == Status.FINISHED) {
			if (ticket.getResolvedAt() == null) {
				ticket.setResolvedAt(LocalDateTime.now());
			}
		} else {
			ticket.setResolvedAt(null);
		}
		ticket.setStatus(next);

		Ticket savedTicket = ticketRepository.saveAndFlush(ticket);
		if (previous != next) {
			ticketEventService.record(savedTicket, TicketEventType.STATUS_CHANGED, caller,
					previous != null ? previous.name() : null, next.name(), null);
		}
		return ticketMapper.toDto(savedTicket, ratingFor(id));
	}

	@Transactional
	public TicketDetailDto assign(Long id, Long assigneeId) {
		User caller = securityUtil.getCurrentUser();
		Ticket ticket = ticketAccess.readable(id, caller);
		ticketAccess.requireStaff(caller, "assign tickets");
		String previousAssignee = ticket.getAssignedTo() != null ? ticket.getAssignedTo().getUsername() : null;

		if (assigneeId == null) {
			ticket.setAssignedTo(null);
			ticket.setAssignedBy(null);
		} else {
			User assignee = userRepository.findById(assigneeId)
					.orElseThrow(() -> new EntityNotFoundException("User " + assigneeId + " not found"));
			if (assignee.getRole() != Role.AGENT) {
				throw new BadRequestException("User " + assigneeId + " is not an AGENT");
			}
			ticket.setAssignedTo(assignee);
			ticket.setAssignedBy(caller);
		}

		Ticket savedTicket = ticketRepository.saveAndFlush(ticket);
		String newAssignee = savedTicket.getAssignedTo() != null
				? savedTicket.getAssignedTo().getUsername()
				: null;
		if (!Objects.equals(previousAssignee, newAssignee)) {
			ticketEventService.record(savedTicket, TicketEventType.ASSIGNED, caller, previousAssignee,
					newAssignee, null);
		}
		return ticketMapper.toDto(savedTicket, ratingFor(id));
	}

	@Transactional
	public TicketDetailDto claim(Long id) {
		User caller = securityUtil.getCurrentUser();
		Ticket ticket = ticketAccess.readable(id, caller);

		if (ticket.getAssignedTo() != null) {
			if (!ticket.getAssignedTo().getId().equals(caller.getId())) {
				throw new DuplicateResourceException(
						"Ticket " + id + " is already assigned to " + ticket.getAssignedTo().getUsername());
			}
			return ticketMapper.toDto(ticket, ratingFor(id));
		}

		ticket.setAssignedTo(caller);
		ticket.setAssignedBy(caller);
		Ticket savedTicket = ticketRepository.saveAndFlush(ticket);
		ticketEventService.record(savedTicket, TicketEventType.ASSIGNED, caller, null, caller.getUsername(), null);
		return ticketMapper.toDto(savedTicket, ratingFor(id));
	}

	@Transactional
	public TicketDetailDto reopen(Long id, ReopenTicketDto body) {
		User caller = securityUtil.getCurrentUser();
		Ticket ticket = ticketAccess.readable(id, caller);

		boolean isOwner = ticket.getCreatedBy() != null
				&& ticket.getCreatedBy().getId().equals(caller.getId());
		boolean isStaff = caller.getRole() == Role.AGENT || caller.getRole() == Role.ADMIN;
		if (!isOwner && !isStaff) {
			throw new AccessDeniedException("Only the ticket creator or an agent/admin may reopen a ticket");
		}
		if (ticket.getStatus() != Status.FINISHED) {
			throw new BadRequestException("Only FINISHED tickets can be reopened");
		}

		ticket.setStatus(Status.OPEN);
		ticket.setResolvedAt(null);
		ticket.setReopenedCount(ticket.getReopenedCount() + 1);
		Ticket savedTicket = ticketRepository.saveAndFlush(ticket);

		String reason = body != null && body.getReason() != null && !body.getReason().isBlank()
				? body.getReason().trim()
				: null;
		ticketEventService.record(savedTicket, TicketEventType.REOPENED, caller,
				Status.FINISHED.name(), Status.OPEN.name(), reason);
		return ticketMapper.toDto(savedTicket, ratingFor(id));
	}

	@Transactional
	public FeedbackDto addFeedback(Long id, FeedbackCreateDto dto) {
		User caller = securityUtil.getCurrentUser();
		Ticket ticket = ticketAccess.readable(id, caller);

		if (ticket.getCreatedBy() == null || !ticket.getCreatedBy().getId().equals(caller.getId())) {
			throw new AccessDeniedException("Only the ticket creator may rate the resolution");
		}
		if (ticket.getStatus() != Status.FINISHED) {
			throw new BadRequestException("Feedback is only allowed on FINISHED tickets");
		}
		if (ticketFeedbackRepository.existsByTicketId(id)) {
			throw new DuplicateResourceException("Feedback already submitted for ticket " + id);
		}

		TicketFeedback feedback = TicketFeedback.builder()
				.ticket(ticket)
				.rating(dto.getRating())
				.comment(dto.getComment())
				.createdBy(caller)
				.build();
		TicketFeedback saved = ticketFeedbackRepository.saveAndFlush(feedback);

		ticketEventService.record(ticket, TicketEventType.FEEDBACK_ADDED, caller, null,
				String.valueOf(saved.getRating()), "{\"rating\":" + saved.getRating() + "}");

		return new FeedbackDto(
				saved.getId(),
				ticket.getId(),
				saved.getRating(),
				saved.getComment(),
				caller.getId(),
				caller.getUsername(),
				saved.getCreatedAt());
	}

	@Transactional(readOnly = true)
	public List<TicketEventDto> getEvents(Long id) {
		ticketAccess.readable(id, securityUtil.getCurrentUser());
		return ticketEventRepository.findByTicketIdOrderByCreatedAtAscIdAsc(id)
				.stream()
				.map(ticketEventMapper::toDto)
				.toList();
	}

	@Override
	@Transactional
	public void deleteTicket(Long id, boolean hard) {
		User caller = securityUtil.getCurrentUser();
		Ticket ticket = ticketAccess.readable(id, caller);

		if (hard) {
			if (caller.getRole() != Role.ADMIN) {
				throw new AccessDeniedException("Only an ADMIN may hard-delete a ticket");
			}
			demoGuard.requireNotDemo(caller, "permanent deletion (archiving works)");
			ticketFeedbackRepository.deleteByTicketId(id);
			ticketEventRepository.deleteByTicketId(id);
			ticketRepository.delete(ticket);
			return;
		}

		ticket.setArchived(true);
		ticketRepository.saveAndFlush(ticket);
	}

	@Override
	@Transactional
	public void assignTo(Ticket newTicket) {
		newTicket.setAssignedTo(selectLeastBusyAgent());
	}

	@Transactional(readOnly = true)
	public StatsDto getStats() {
		User currentUser = securityUtil.getCurrentUser();

		Map<String, Long> byStatus = new LinkedHashMap<>();
		for (Status status : STATUS_ORDER) {
			byStatus.put(status.name(), 0L);
		}
		for (Object[] row : ticketRepository.countGroupByStatus()) {
			byStatus.put(((Status) row[0]).name(), ((Number) row[1]).longValue());
		}

		Map<String, Long> byPriority = new LinkedHashMap<>();
		for (Priority priority : Priority.values()) {
			byPriority.put(priority.name(), 0L);
		}
		Set<String> knownPriorities = byPriority.keySet();
		for (Object[] row : ticketRepository.countGroupByPriority()) {
			String key = row[0] != null ? row[0].toString().toUpperCase(java.util.Locale.ROOT) : null;
			if (key != null && knownPriorities.contains(key)) {
				byPriority.put(key, ((Number) row[1]).longValue());
			}
		}

		LocalDate today = LocalDate.now();
		List<DailyCountDto> last7Days = new ArrayList<>(7);
		for (int i = 6; i >= 0; i--) {
			LocalDate day = today.minusDays(i);
			LocalDateTime start = day.atStartOfDay();
			LocalDateTime end = start.plusDays(1);
			long created = ticketRepository.countCreatedBetween(start, end);
			long closed = ticketRepository.countClosedBetween(start, end);
			last7Days.add(new DailyCountDto(day, created, closed));
		}

		return new StatsDto(
				ticketRepository.countByArchivedFalse(),
				ticketRepository.countUnassigned(),
				byStatus,
				byPriority,
				ticketRepository.countOpenForUser(currentUser),
				last7Days);
	}

	private Integer ratingFor(Long ticketId) {
		return ticketFeedbackRepository.findRatingByTicketId(ticketId).orElse(null);
	}

	private Map<Long, Integer> ratingsFor(List<Ticket> tickets) {
		if (tickets == null || tickets.isEmpty()) {
			return Map.of();
		}
		List<Long> ids = tickets.stream().map(Ticket::getId).toList();
		Map<Long, Integer> ratings = new HashMap<>();
		for (Object[] row : ticketFeedbackRepository.findRatingsByTicketIds(ids)) {
			ratings.put(((Number) row[0]).longValue(), (Integer) row[1]);
		}
		return ratings;
	}

	private Status parseStatus(String rawStatus) {
		if (rawStatus == null || rawStatus.isBlank()) {
			throw new BadRequestException("status must not be blank");
		}
		try {
			return Status.valueOf(rawStatus.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new BadRequestException(
					"Invalid status '" + rawStatus + "'. Allowed: PENDING, OPEN, EXECUTED, FINISHED");
		}
	}

	private User selectLeastBusyAgent() {
		User leastBusy = null;
		long lowestLoad = Long.MAX_VALUE;
		for (User agent : userRepository.findByRole(Role.AGENT)) {
			long load = ticketRepository.countByAssignedTo(agent);
			if (load < lowestLoad) {
				lowestLoad = load;
				leastBusy = agent;
			}
		}
		return leastBusy;
	}
}
