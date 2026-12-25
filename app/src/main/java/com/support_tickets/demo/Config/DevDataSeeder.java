package com.support_tickets.demo.Config;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.support_tickets.demo.entity.Organization;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.SlaPolicy;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.OrganizationRepository;
import com.support_tickets.demo.repository.ProjectRepository;
import com.support_tickets.demo.repository.SlaPolicyRepository;
import com.support_tickets.demo.repository.UserRepository;
import com.support_tickets.demo.security.SystemTenant;
import com.support_tickets.demo.service.OrganizationService;
import com.support_tickets.demo.service.SlaDefaults;

/**
 * Local development accounts in the "demo" workspace. Idempotent, and system-scoped
 * because it runs at startup with no user logged in.
 */
@Component
@Profile("dev")
public class DevDataSeeder implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

	public static final String ORG_SLUG = OrganizationService.DEMO_SLUG;
	private static final String ORG_NAME = "Relay Demo";
	private static final String ADMIN_USERNAME = "admin";
	private static final List<String> AGENT_USERNAMES = List.of("agent1", "agent2");
	private static final String PROJECT_NAME = "Platform";

	private final OrganizationRepository organizationRepository;
	private final UserRepository userRepository;
	private final ProjectRepository projectRepository;
	private final SlaPolicyRepository slaPolicyRepository;
	private final PasswordEncoder passwordEncoder;
	private final SystemTenant systemTenant;
	private final String adminPassword;
	private final String agentPassword;

	public DevDataSeeder(OrganizationRepository organizationRepository,
			UserRepository userRepository,
			ProjectRepository projectRepository,
			SlaPolicyRepository slaPolicyRepository,
			PasswordEncoder passwordEncoder,
			SystemTenant systemTenant,
			@Value("${SEED_ADMIN_PASSWORD:admin123}") String adminPassword,
			@Value("${SEED_AGENT_PASSWORD:agent123}") String agentPassword) {
		this.organizationRepository = organizationRepository;
		this.userRepository = userRepository;
		this.projectRepository = projectRepository;
		this.slaPolicyRepository = slaPolicyRepository;
		this.passwordEncoder = passwordEncoder;
		this.systemTenant = systemTenant;
		this.adminPassword = adminPassword;
		this.agentPassword = agentPassword;
	}

	@Override
	public void run(ApplicationArguments args) {
		systemTenant.run(() -> {
			Organization organization = organizationRepository.findBySlug(ORG_SLUG)
					.orElseGet(() -> organizationRepository.save(
							Organization.builder().name(ORG_NAME).slug(ORG_SLUG).build()));
			Long organizationId = organization.getId();

			seedUser(ADMIN_USERNAME, Role.ADMIN, adminPassword, organizationId);
			for (String username : AGENT_USERNAMES) {
				seedUser(username, Role.AGENT, agentPassword, organizationId);
			}
			seedProject(organizationId);
			seedSlaPolicies(organizationId);
		});
	}

	private void seedUser(String username, Role role, String rawPassword, Long organizationId) {
		if (userRepository.existsByUsername(username)) {
			return;
		}
		userRepository.save(User.builder()
				.username(username)
				.email(username + "@seed.local")
				.password(passwordEncoder.encode(rawPassword))
				.role(role)
				.organizationId(organizationId)
				.build());
		log.info("Seeded dev user '{}'", username);
	}

	private void seedProject(Long organizationId) {
		if (projectRepository.existsByOrganizationIdAndName(organizationId, PROJECT_NAME)) {
			return;
		}
		projectRepository.save(Project.builder().name(PROJECT_NAME).organizationId(organizationId).build());
		log.info("Seeded dev project '{}'", PROJECT_NAME);
	}

	private void seedSlaPolicies(Long organizationId) {
		for (SlaPolicy policy : SlaDefaults.policiesFor(organizationId)) {
			Priority priority = policy.getPriority();
			if (slaPolicyRepository.findByOrganizationIdAndPriority(organizationId, priority).isEmpty()) {
				slaPolicyRepository.save(policy);
			}
		}
	}
}
