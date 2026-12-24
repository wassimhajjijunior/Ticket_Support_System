package com.support_tickets.demo.dto;

/** What an anonymous visitor of a customer portal may know about a workspace: nothing internal. */
public record PublicOrganizationDto(String name, String slug) {
}
