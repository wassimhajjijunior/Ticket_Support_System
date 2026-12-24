package com.support_tickets.demo.service;

import java.util.ArrayList;
import java.util.List;

import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.SlaPolicy;

/**
 * Starting SLA targets for a new workspace, in minutes. Same values V2 seeded for the
 * original single desk; an admin can change them per workspace afterwards.
 */
public final class SlaDefaults {

	private SlaDefaults() {
	}

	public static int firstResponseMinutes(Priority priority) {
		return switch (priority) {
			case URGENT -> 30;
			case HIGH -> 120;
			case MEDIUM -> 480;
			case LOW -> 1440;
		};
	}

	public static int resolutionMinutes(Priority priority) {
		return switch (priority) {
			case URGENT -> 240;
			case HIGH -> 480;
			case MEDIUM -> 2880;
			case LOW -> 7200;
		};
	}

	public static List<SlaPolicy> policiesFor(Long organizationId) {
		List<SlaPolicy> policies = new ArrayList<>();
		for (Priority priority : Priority.values()) {
			policies.add(SlaPolicy.builder()
					.organizationId(organizationId)
					.priority(priority)
					.firstResponseMinutes(firstResponseMinutes(priority))
					.resolutionMinutes(resolutionMinutes(priority))
					.build());
		}
		return policies;
	}
}
