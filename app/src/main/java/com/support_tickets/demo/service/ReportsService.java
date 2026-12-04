package com.support_tickets.demo.service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.support_tickets.demo.dto.AgentLoadDto;
import com.support_tickets.demo.dto.BacklogBucketDto;
import com.support_tickets.demo.dto.ReportsDto;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.TicketFeedbackRepository;
import com.support_tickets.demo.repository.TicketRepository;
import com.support_tickets.demo.repository.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ReportsService {

	private static final List<String> BUCKETS = List.of("0-1d", "1-3d", "3-7d", "7d+");

	private final TicketRepository ticketRepository;
	private final TicketFeedbackRepository ticketFeedbackRepository;
	private final UserRepository userRepository;

	@Transactional(readOnly = true)
	public ReportsDto build() {
		LocalDateTime now = LocalDateTime.now();

		Map<String, Double> slaCompliance = new LinkedHashMap<>();
		Map<String, Long> totals = toCountMap(ticketRepository.countResolutionTargetsByPriority());
		Map<String, Long> compliant = toCountMap(ticketRepository.countResolutionMetByPriority());
		for (Object[] row : ticketRepository.countResolutionOpenOnTimeByPriority(now)) {
			String priority = key(row[0]);
			compliant.merge(priority, ((Number) row[1]).longValue(), Long::sum);
		}
		for (Priority priority : Priority.values()) {
			long total = totals.getOrDefault(priority.name(), 0L);
			long met = compliant.getOrDefault(priority.name(), 0L);
			slaCompliance.put(priority.name(), total == 0 ? 0.0 : round((double) met / total));
		}

		List<AgentLoadDto> openPerAgent = new ArrayList<>();
		Map<Long, Long> loadByAgent = new LinkedHashMap<>();
		for (Object[] row : ticketRepository.countOpenPerAgent()) {
			loadByAgent.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
		}
		for (User agent : userRepository.findByRole(Role.AGENT)) {
			openPerAgent.add(new AgentLoadDto(agent.getId(), agent.getUsername(),
					loadByAgent.getOrDefault(agent.getId(), 0L)));
		}

		List<BacklogBucketDto> backlogAgeing = new ArrayList<>();
		backlogAgeing.add(new BacklogBucketDto(BUCKETS.get(0),
				ticketRepository.countOpenBacklogBetween(now.minusDays(1), now)));
		backlogAgeing.add(new BacklogBucketDto(BUCKETS.get(1),
				ticketRepository.countOpenBacklogBetween(now.minusDays(3), now.minusDays(1))));
		backlogAgeing.add(new BacklogBucketDto(BUCKETS.get(2),
				ticketRepository.countOpenBacklogBetween(now.minusDays(7), now.minusDays(3))));
		backlogAgeing.add(new BacklogBucketDto(BUCKETS.get(3),
				ticketRepository.countOpenBacklogBetween(LocalDateTime.of(1970, 1, 1, 0, 0), now.minusDays(7))));

		Object[] csat = ticketFeedbackRepository.averageRating();
		double csatAverage = 0.0;
		long csatResponses = 0;
		if (csat != null && csat.length >= 2) {
			if (csat[0] != null) {
				csatAverage = round(((Number) csat[0]).doubleValue());
			}
			if (csat[1] != null) {
				csatResponses = ((Number) csat[1]).longValue();
			}
		}

		return new ReportsDto(
				slaCompliance,
				averageMinutes(ticketRepository.firstResponsePairs()),
				averageMinutes(ticketRepository.resolutionPairs()),
				openPerAgent,
				backlogAgeing,
				csatAverage,
				csatResponses);
	}

	private double averageMinutes(List<Object[]> pairs) {
		if (pairs == null || pairs.isEmpty()) {
			return 0.0;
		}
		long totalMinutes = 0;
		long count = 0;
		for (Object[] pair : pairs) {
			LocalDateTime start = (LocalDateTime) pair[0];
			LocalDateTime end = (LocalDateTime) pair[1];
			if (start != null && end != null) {
				totalMinutes += Math.max(0L, Duration.between(start, end).toMinutes());
				count++;
			}
		}
		return count == 0 ? 0.0 : round((double) totalMinutes / count);
	}

	private Map<String, Long> toCountMap(List<Object[]> rows) {
		Map<String, Long> result = new LinkedHashMap<>();
		for (Object[] row : rows) {
			result.merge(key(row[0]), ((Number) row[1]).longValue(), Long::sum);
		}
		return result;
	}

	private String key(Object value) {
		return value != null ? value.toString().toUpperCase(java.util.Locale.ROOT) : "UNKNOWN";
	}

	private double round(double value) {
		return Math.round(value * 100.0) / 100.0;
	}
}
