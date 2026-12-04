package com.support_tickets.demo.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class SlaPolicyDto {
	private Long id;
	private String priority;
	private int firstResponseMinutes;
	private int resolutionMinutes;
	private LocalDateTime updatedAt;
}
