package com.support_tickets.demo.service;

import java.time.Duration;
import java.time.LocalDateTime;

import org.springframework.stereotype.Component;

import com.support_tickets.demo.entity.SlaState;

@Component
public class SlaCalculator {

	public SlaState compute(LocalDateTime dueAt, LocalDateTime achievedAt, LocalDateTime windowStart,
			LocalDateTime now) {
		if (dueAt == null) {
			return null;
		}
		if (achievedAt != null) {
			return achievedAt.isAfter(dueAt) ? SlaState.BREACHED : SlaState.MET;
		}
		if (!now.isBefore(dueAt)) {
			return SlaState.BREACHED;
		}
		if (windowStart != null) {
			Duration window = Duration.between(windowStart, dueAt);
			Duration remaining = Duration.between(now, dueAt);
			if (!window.isNegative() && !window.isZero()
					&& remaining.compareTo(window.dividedBy(4)) < 0) {
				return SlaState.AT_RISK;
			}
		}
		return SlaState.ON_TRACK;
	}
}
