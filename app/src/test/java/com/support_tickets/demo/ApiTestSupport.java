package com.support_tickets.demo;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.support_tickets.demo.entity.Organization;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.OrganizationRepository;
import com.support_tickets.demo.repository.ProjectRepository;
import com.support_tickets.demo.repository.UserRepository;
import com.support_tickets.demo.security.SystemTenant;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

abstract class ApiTestSupport {

	protected static final String PASSWORD = "Password123!";
	protected static final MediaType JSON = MediaType.APPLICATION_JSON;
	/** Workspace shared by tests that do not care about tenancy. */
	protected static final String TEST_ORG_SLUG = "test-org";

	@Autowired
	protected SystemTenant systemTenant;

	@Autowired
	protected OrganizationRepository organizationRepository;

	@Autowired
	protected MockMvc mockMvc;

	@Autowired
	protected ObjectMapper objectMapper;

	@Autowired
	protected UserRepository userRepository;

	@Autowired
	protected ProjectRepository projectRepository;

	@Autowired
	protected PasswordEncoder passwordEncoder;

	protected String unique(String prefix) {
		return prefix + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
	}

	/** Test fixtures are written outside any login, so they run system-scoped like a seeder. */
	protected <T> T asSystem(Supplier<T> work) {
		return systemTenant.call(work);
	}

	protected Long testOrgId() {
		return organizationId(TEST_ORG_SLUG);
	}

	protected Long organizationId(String slug) {
		return asSystem(() -> organizationRepository.findBySlug(slug)
				.orElseGet(() -> organizationRepository.save(
						Organization.builder().name("Org " + slug).slug(slug).build()))
				.getId());
	}

	protected User createUserEntity(String username, Role role) {
		return createUserEntity(username, role, testOrgId());
	}

	protected User createUserEntity(String username, Role role, Long organizationId) {
		return asSystem(() -> userRepository.save(User.builder()
				.username(username)
				.email(username + "@example.com")
				.password(passwordEncoder.encode(PASSWORD))
				.role(role)
				.phone("00000000")
				.organizationId(organizationId)
				.build()));
	}

	protected String registerThroughApi() throws Exception {
		testOrgId();
		String username = unique("user");
		Map<String, String> payload = new LinkedHashMap<>();
		payload.put("username", username);
		payload.put("email", username + "@example.com");
		payload.put("password", PASSWORD);
		payload.put("phone", "00000000");
		payload.put("orgSlug", TEST_ORG_SLUG);

		mockMvc.perform(post("/auth/register")
						.contentType(JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk());
		return username;
	}

	protected String login(String username) throws Exception {
		MvcResult result = mockMvc.perform(post("/auth/login")
						.contentType(JSON)
						.content(objectMapper.writeValueAsString(Map.of(
								"username", username,
								"password", PASSWORD))))
				.andExpect(status().isOk())
				.andReturn();
		return json(result).path("token").asText();
	}

	/** Status, assignment, the full queue and stats are staff-only since the ownership rules. */
	protected String staffToken() throws Exception {
		return tokenForRole(Role.AGENT);
	}

	protected String registerAndLogin() throws Exception {
		return login(registerThroughApi());
	}

	protected String tokenForRole(Role role) throws Exception {
		return tokenForRole(role, testOrgId());
	}

	protected String tokenForRole(Role role, Long organizationId) throws Exception {
		String username = unique(role.name().toLowerCase());
		createUserEntity(username, role, organizationId);
		return login(username);
	}

	protected void setPolicy(String adminToken, String priority, int firstResponseMinutes,
			int resolutionMinutes) throws Exception {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("firstResponseMinutes", firstResponseMinutes);
		body.put("resolutionMinutes", resolutionMinutes);

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
						.put("/sla/policies/" + priority)
						.header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
						.contentType(JSON)
						.content(objectMapper.writeValueAsString(body)))
				.andExpect(status().isOk());
	}

	protected MvcResult createTicketWithPriority(String token, String title, String priority,
			Long projectId) throws Exception {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("title", title);
		body.put("description", "integration test ticket");
		body.put("priority", priority);
		body.put("projectId", projectId);

		return mockMvc.perform(post("/ticket/create")
						.header(HttpHeaders.AUTHORIZATION, bearer(token))
						.contentType(JSON)
						.content(objectMapper.writeValueAsString(body)))
				.andExpect(status().isCreated())
				.andReturn();
	}

	protected Project createProjectEntity() {
		return createProjectEntity(testOrgId());
	}

	protected Project createProjectEntity(Long organizationId) {
		return asSystem(() -> projectRepository.save(Project.builder()
				.name(unique("project"))
				.organizationId(organizationId)
				.build()));
	}

	protected MvcResult createTicket(String token, String title, Long projectId) throws Exception {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("title", title);
		body.put("description", "integration test ticket");
		body.put("priority", "high");
		body.put("projectId", projectId);

		return mockMvc.perform(post("/ticket/create")
						.header(HttpHeaders.AUTHORIZATION, bearer(token))
						.contentType(JSON)
						.content(objectMapper.writeValueAsString(body)))
				.andExpect(status().isCreated())
				.andReturn();
	}

	protected long createTicketId(String token, String title, Long projectId) throws Exception {
		return json(createTicket(token, title, projectId)).path("id").asLong();
	}

	protected JsonNode json(MvcResult result) throws Exception {
		return objectMapper.readTree(result.getResponse().getContentAsString());
	}

	protected String bearer(String token) {
		return "Bearer " + token;
	}
}
