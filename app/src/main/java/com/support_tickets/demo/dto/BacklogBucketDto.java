package com.support_tickets.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class BacklogBucketDto {
	private String bucket;
	private long count;
}
