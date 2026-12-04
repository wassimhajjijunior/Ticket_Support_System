package com.support_tickets.demo.dto;

import java.util.List;
import java.util.Map;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class ReportsDto {
	private Map<String, Double> slaCompliance;
	private double avgFirstResponseMinutes;
	private double avgResolutionMinutes;
	private List<AgentLoadDto> openPerAgent;
	private List<BacklogBucketDto> backlogAgeing;
	private double csatAverage;
	private long csatResponses;
}
