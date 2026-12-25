package com.support_tickets.demo.dto;

/** The caller's own workspace. {@code portalPath} is the link customers use to sign up. */
public record OrganizationDto(Long id, String name, String slug, String portalPath) {
}
