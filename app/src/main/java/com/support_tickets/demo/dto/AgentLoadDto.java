package com.support_tickets.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class AgentLoadDto {
	private Long agentId;
	private String name;
	private long open;
}
