package com.support_tickets.demo.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.support_tickets.demo.dto.SlaPolicyDto;
import com.support_tickets.demo.dto.SlaPolicyUpdateDto;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.SlaPolicy;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.repository.SlaPolicyRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class SlaService {

	private final SlaPolicyRepository slaPolicyRepository;

	/**
	 * Snapshots the targets onto the ticket from the priority's policy.
	 * No policy means no target (ticket is still created).
	 */
	@Transactional(readOnly = true)
	public void applyPolicy(Ticket ticket, Priority priority) {
		SlaPolicy policy = slaPolicyRepository.findByPriority(priority).orElse(null);
		if (policy == null) {
			ticket.setFirstResponseDueAt(null);
			ticket.setResolutionDueAt(null);
			return;
		}
		LocalDateTime base = ticket.getCreatedAt() != null ? ticket.getCreatedAt() : LocalDateTime.now();
		ticket.setFirstResponseDueAt(base.plusMinutes(policy.getFirstResponseMinutes()));
		ticket.setResolutionDueAt(base.plusMinutes(policy.getResolutionMinutes()));
	}

	@Transactional(readOnly = true)
	public List<SlaPolicyDto> listPolicies() {
		return slaPolicyRepository.findAll(Sort.by(Sort.Direction.ASC, "id"))
				.stream()
				.map(this::toDto)
				.toList();
	}

	@Transactional
	public SlaPolicyDto updatePolicy(Priority priority, SlaPolicyUpdateDto dto) {
		SlaPolicy policy = slaPolicyRepository.findByPriority(priority)
				.orElseGet(() -> SlaPolicy.builder().priority(priority).build());
		policy.setFirstResponseMinutes(dto.getFirstResponseMinutes());
		policy.setResolutionMinutes(dto.getResolutionMinutes());
		return toDto(slaPolicyRepository.saveAndFlush(policy));
	}

	private SlaPolicyDto toDto(SlaPolicy policy) {
		return new SlaPolicyDto(
				policy.getId(),
				policy.getPriority().name(),
				policy.getFirstResponseMinutes(),
				policy.getResolutionMinutes(),
				policy.getUpdatedAt());
	}
}
