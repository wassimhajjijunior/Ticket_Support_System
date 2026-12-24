package com.support_tickets.demo.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.support_tickets.demo.dto.OrganizationDto;
import com.support_tickets.demo.dto.PublicOrganizationDto;
import com.support_tickets.demo.service.OrganizationService;

@RestController
public class OrganizationController {

	private final OrganizationService organizationService;

	public OrganizationController(OrganizationService organizationService) {
		this.organizationService = organizationService;
	}

	@GetMapping("/org/current")
	public ResponseEntity<OrganizationDto> current() {
		return ResponseEntity.ok(organizationService.current());
	}

	/** Public: lets the customer portal page show which workspace you are joining. */
	@GetMapping("/public/org/{slug}")
	public ResponseEntity<PublicOrganizationDto> publicOrganization(@PathVariable String slug) {
		return ResponseEntity.ok(organizationService.findPublic(slug));
	}
}
