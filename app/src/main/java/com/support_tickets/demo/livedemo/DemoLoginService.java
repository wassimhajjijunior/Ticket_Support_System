package com.support_tickets.demo.livedemo;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.support_tickets.demo.dto.JwtResponse;
import com.support_tickets.demo.entity.Organization;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.OrganizationRepository;
import com.support_tickets.demo.repository.UserRepository;
import com.support_tickets.demo.security.AppUserPrincipal;
import com.support_tickets.demo.security.JwtUtil;
import com.support_tickets.demo.security.SystemTenant;
import com.support_tickets.demo.service.OrganizationService;

/**
 * Signs a visitor into one of the shared demo accounts without a password. Demo accounts have
 * random, never-shown passwords, so this is the only way in. The account must belong to the
 * demo workspace: a same-named account elsewhere is never handed out.
 */
@Service
@Profile("demo")
public class DemoLoginService {

	private final SystemTenant systemTenant;
	private final OrganizationRepository organizationRepository;
	private final UserRepository userRepository;
	private final JwtUtil jwtUtil;

	public DemoLoginService(SystemTenant systemTenant,
			OrganizationRepository organizationRepository,
			UserRepository userRepository,
			JwtUtil jwtUtil) {
		this.systemTenant = systemTenant;
		this.organizationRepository = organizationRepository;
		this.userRepository = userRepository;
		this.jwtUtil = jwtUtil;
	}

	public JwtResponse login(Role role) {
		String username = DemoAccounts.entryFor(role)
				.orElseThrow(() -> new IllegalArgumentException("role is required (USER, AGENT or ADMIN)"));
		return systemTenant.call(() -> {
			Long demoOrganizationId = organizationRepository.findBySlug(OrganizationService.DEMO_SLUG)
					.map(Organization::getId)
					.orElseThrow(DemoLoginService::notReady);
			User user = userRepository.findByUsername(username);
			if (user == null || !demoOrganizationId.equals(user.getOrganizationId()) || user.getRole() != role) {
				throw notReady();
			}
			return new JwtResponse(jwtUtil.generateToken(AppUserPrincipal.from(user)));
		});
	}

	private static ResponseStatusException notReady() {
		return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The live demo is not available right now");
	}
}
