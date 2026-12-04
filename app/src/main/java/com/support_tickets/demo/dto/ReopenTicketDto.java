package com.support_tickets.demo.dto;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class ReopenTicketDto {

	@Size(max = 2000, message = "reason must be at most 2000 characters")
	private String reason;
}
