package com.support_tickets.demo.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class SlaPolicyUpdateDto {

	@NotNull(message = "firstResponseMinutes is required")
	@Min(value = 1, message = "firstResponseMinutes must be at least 1")
	private Integer firstResponseMinutes;

	@NotNull(message = "resolutionMinutes is required")
	@Min(value = 1, message = "resolutionMinutes must be at least 1")
	private Integer resolutionMinutes;
}
