package com.support_tickets.demo.service;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.support_tickets.demo.dto.OrganizationDto;
import com.support_tickets.demo.dto.PublicOrganizationDto;
import com.support_tickets.demo.entity.Organization;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.exception.EntityNotFoundException;
import com.support_tickets.demo.repository.OrganizationRepository;
import com.support_tickets.demo.repository.ProjectRepository;
import com.support_tickets.demo.repository.SlaPolicyRepository;
import com.support_tickets.demo.security.SecurityUtil;

@Service
public class OrganizationService {

	public static final String DEFAULT_PROJECT_NAME = "General";
	/** Workspace 1, created by V3. Hosts the live demo when the demo profile is on. */
	public static final String DEMO_SLUG = "demo";

	private static final int MAX_SLUG_LENGTH = 40;
	private static final Set<String> RESERVED_SLUGS = Set.of(
			DEMO_SLUG, "app", "api", "admin", "www", "login", "signup", "register", "p", "public",
			"static", "healthz", "support", "relay");

	private final OrganizationRepository organizationRepository;
	private final ProjectRepository projectRepository;
	private final SlaPolicyRepository slaPolicyRepository;
	private final SecurityUtil securityUtil;

	public OrganizationService(OrganizationRepository organizationRepository,
			ProjectRepository projectRepository,
			SlaPolicyRepository slaPolicyRepository,
			SecurityUtil securityUtil) {
		this.organizationRepository = organizationRepository;
		this.projectRepository = projectRepository;
		this.slaPolicyRepository = slaPolicyRepository;
		this.securityUtil = securityUtil;
	}

	/**
	 * Creates a workspace with a default project and default SLA policies.
	 * Must run inside {@code SystemTenant}: the rows belong to a workspace the caller is not in yet.
	 */
	public Organization createWorkspace(String companyName) {
		String name = companyName.trim();
		Organization organization = organizationRepository.save(Organization.builder()
				.name(name)
				.slug(availableSlug(name))
				.build());
		projectRepository.save(Project.builder()
				.name(DEFAULT_PROJECT_NAME)
				.organizationId(organization.getId())
				.build());
		slaPolicyRepository.saveAll(SlaDefaults.policiesFor(organization.getId()));
		return organization;
	}

	@Transactional(readOnly = true)
	public OrganizationDto current() {
		Long organizationId = securityUtil.currentPrincipal().organizationId();
		Organization organization = organizationRepository.findById(organizationId)
				.orElseThrow(() -> new EntityNotFoundException("Workspace not found"));
		return new OrganizationDto(organization.getId(), organization.getName(), organization.getSlug(),
				"/p/" + organization.getSlug());
	}

	@Transactional(readOnly = true)
	public PublicOrganizationDto findPublic(String slug) {
		return organizationRepository.findBySlug(normalizeSlugInput(slug))
				.map(organization -> new PublicOrganizationDto(organization.getName(), organization.getSlug()))
				.orElseThrow(() -> new EntityNotFoundException("Workspace '" + slug + "' not found"));
	}

	public static String normalizeSlugInput(String slug) {
		return slug == null ? "" : slug.trim().toLowerCase(Locale.ROOT);
	}

	static String slugify(String name) {
		String ascii = Normalizer.normalize(name, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
		String slug = ascii.toLowerCase(Locale.ROOT)
				.replaceAll("[^a-z0-9]+", "-")
				.replaceAll("(^-+|-+$)", "");
		if (slug.length() > MAX_SLUG_LENGTH) {
			slug = slug.substring(0, MAX_SLUG_LENGTH).replaceAll("-+$", "");
		}
		return slug.isEmpty() ? "workspace" : slug;
	}

	private String availableSlug(String name) {
		String base = slugify(name);
		String candidate = base;
		int suffix = 2;
		while (RESERVED_SLUGS.contains(candidate) || organizationRepository.existsBySlug(candidate)) {
			candidate = base + "-" + suffix++;
		}
		return candidate;
	}
}
