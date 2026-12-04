package com.support_tickets.demo.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.support_tickets.demo.dto.SlaPolicyDto;
import com.support_tickets.demo.dto.SlaPolicyUpdateDto;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.exception.BadRequestException;
import com.support_tickets.demo.service.SlaService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/sla")
public class SlaController {

	private final SlaService slaService;

	public SlaController(SlaService slaService) {
		this.slaService = slaService;
	}

	@GetMapping("/policies")
	public ResponseEntity<List<SlaPolicyDto>> getPolicies() {
		return ResponseEntity.ok(slaService.listPolicies());
	}

	@PutMapping("/policies/{priority}")
	@PreAuthorize("hasRole('ADMIN')")
	public ResponseEntity<SlaPolicyDto> updatePolicy(@PathVariable String priority,
			@Valid @RequestBody SlaPolicyUpdateDto policyUpdate) {
		Priority parsed;
		try {
			parsed = Priority.from(priority);
		} catch (IllegalArgumentException ex) {
			throw new BadRequestException(ex.getMessage());
		}
		return ResponseEntity.ok(slaService.updatePolicy(parsed, policyUpdate));
	}
}
