package com.support_tickets.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class VisibilitySummaryDto {
	private long publicComments;
	private long internalNotes;
}
