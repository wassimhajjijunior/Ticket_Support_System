package com.support_tickets.demo.livedemo;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import com.support_tickets.demo.entity.Organization;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.OrganizationRepository;
import com.support_tickets.demo.security.SystemTenant;
import com.support_tickets.demo.service.OrganizationService;

/**
 * Keeps the public demo usable for the next visitor. Everyone shares the same three accounts,
 * so anything that would lock others out or outlive the nightly reset is refused: changing
 * accounts, creating logins, hard deletes, and joining the demo workspace as a new customer.
 * Everything else (tickets, comments, assignment, SLA settings) stays open and is reset nightly.
 *
 * Inactive unless {@code app.demo.enabled=true} (the demo profile), so the same workspace
 * behaves normally in local development.
 */
@Component
public class DemoGuard {

	private final boolean enabled;
	private final SystemTenant systemTenant;
	private final OrganizationRepository organizationRepository;
	private volatile Long demoOrganizationId;

	public DemoGuard(@Value("${app.demo.enabled:false}") boolean enabled,
			SystemTenant systemTenant,
			OrganizationRepository organizationRepository) {
		this.enabled = enabled;
		this.systemTenant = systemTenant;
		this.organizationRepository = organizationRepository;
	}

	public void requireNotDemo(User caller, String action) {
		if (enabled && caller != null && isDemoWorkspace(caller.getOrganizationId())) {
			throw new AccessDeniedException("Not available in the live demo: " + action
					+ ". Create your own workspace to try it.");
		}
	}

	public void requireNotDemoSignup(String orgSlug) {
		if (enabled && OrganizationService.DEMO_SLUG.equals(OrganizationService.normalizeSlugInput(orgSlug))) {
			throw new AccessDeniedException(
					"The live demo does not accept new accounts. Create your own workspace instead.");
		}
	}

	private boolean isDemoWorkspace(Long organizationId) {
		Long demoId = demoOrganizationId();
		return demoId != null && demoId.equals(organizationId);
	}

	private Long demoOrganizationId() {
		Long cached = demoOrganizationId;
		if (cached == null) {
			cached = systemTenant.call(() -> organizationRepository.findBySlug(OrganizationService.DEMO_SLUG)
					.map(Organization::getId)
					.orElse(null));
			demoOrganizationId = cached;
		}
		return cached;
	}
}
