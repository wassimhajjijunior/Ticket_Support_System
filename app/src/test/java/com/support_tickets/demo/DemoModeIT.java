package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;

import com.fasterxml.jackson.databind.JsonNode;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.livedemo.DemoAccounts;
import com.support_tickets.demo.livedemo.DemoDataSeeder;
import com.support_tickets.demo.repository.TicketEventRepository;
import com.support_tickets.demo.repository.TicketRepository;
import com.support_tickets.demo.service.OrganizationService;

import jakarta.persistence.EntityManager;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({ "test", "demo" })
class DemoModeIT extends ApiTestSupport {

	/** 40 stories, one of them archived. */
	private static final int VISIBLE_TICKETS = 39;

	@Autowired
	private DemoDataSeeder demoDataSeeder;

	@Autowired
	private TicketRepository ticketRepository;

	@Autowired
	private TicketEventRepository ticketEventRepository;

	@Autowired
	private EntityManager entityManager;

	@BeforeEach
	void freshStory() {
		assertThat(demoDataSeeder.reset()).isTrue();
	}

	@Test
	void seededWorkspaceLooksLikeARealDesk() throws Exception {
		String admin = demoToken("ADMIN");

		JsonNode stats = json(mockMvc.perform(get("/ticket/stats").header(HttpHeaders.AUTHORIZATION, bearer(admin)))
				.andExpect(status().isOk()).andReturn());
		assertThat(stats.path("total").asLong()).isEqualTo(VISIBLE_TICKETS);
		assertThat(stats.path("unassigned").asLong()).isEqualTo(2);
		for (String status : List.of("OPEN", "EXECUTED", "FINISHED")) {
			assertThat(stats.path("byStatus").path(status).asLong()).as(status).isPositive();
		}

		List<String> slaStates = tickets(search(admin)).stream().map(t -> t.path("slaState").asText()).toList();
		assertThat(slaStates).contains("MET", "BREACHED", "AT_RISK", "ON_TRACK");
		assertThat(tickets(search(admin)).stream().filter(t -> !t.path("rating").isNull()).count())
				.as("rated tickets").isGreaterThanOrEqualTo(5);

		mockMvc.perform(get("/ticket/reports").header(HttpHeaders.AUTHORIZATION, bearer(admin)))
				.andExpect(status().isOk());
	}

	@Test
	void eachRoleLandsOnSomethingWorthShowing() throws Exception {
		String customer = demoToken("USER");
		mockMvc.perform(get("/user/me").header(HttpHeaders.AUTHORIZATION, bearer(customer)))
				.andExpect(jsonPath("$.username").value(DemoAccounts.CUSTOMER))
				.andExpect(jsonPath("$.role").value("USER"));
		List<JsonNode> mine = tickets(json(mockMvc.perform(get("/ticket/myTickets")
				.header(HttpHeaders.AUTHORIZATION, bearer(customer))).andExpect(status().isOk()).andReturn()));
		JsonNode toRate = byTitle(mine, "Send invoices to a different email");
		assertThat(toRate.path("status").asText()).isEqualTo("FINISHED");
		assertThat(toRate.path("rating").isNull()).isTrue();
		mockMvc.perform(get("/ticket/allTickets").header(HttpHeaders.AUTHORIZATION, bearer(customer)))
				.andExpect(status().isForbidden());

		long conversation = byTitle(mine, "Offline mode loses drafts").path("id").asLong();
		JsonNode visibleToCustomer = json(mockMvc.perform(get("/ticket/" + conversation + "/comments")
				.header(HttpHeaders.AUTHORIZATION, bearer(customer))).andExpect(status().isOk()).andReturn());
		assertThat(visibleToCustomer).hasSize(3);
		assertThat(visibleToCustomer.findValuesAsText("visibility")).containsOnly("PUBLIC");

		String agent = demoToken("AGENT");
		List<JsonNode> queue = tickets(json(mockMvc.perform(get("/ticket/myQueue")
				.header(HttpHeaders.AUTHORIZATION, bearer(agent))).andExpect(status().isOk()).andReturn()));
		assertThat(byTitle(queue, "500 error when saving notification preferences").path("slaState").asText())
				.isEqualTo("AT_RISK");
		assertThat(byTitle(queue, "Charged twice for the December invoice").path("slaState").asText())
				.isEqualTo("BREACHED");
		JsonNode agentView = json(mockMvc.perform(get("/ticket/" + conversation + "/comments")
				.header(HttpHeaders.AUTHORIZATION, bearer(agent))).andExpect(status().isOk()).andReturn());
		assertThat(agentView).hasSize(4);
	}

	/** Regression: on PostgreSQL, workspace 1 already holds V2's SLA policies before the first demo boot. */
	@Test
	void firstBootOnAMigratedDatabaseReusesExistingPoliciesAndProjects() throws Exception {
		Long demoWorkspace = organizationId(OrganizationService.DEMO_SLUG);
		asSystem(() -> {
			for (String entity : List.of("TicketFeedback", "TicketEvent", "Comment", "Ticket")) {
				entityManager.createQuery("delete from " + entity + " e where e.organizationId = :organizationId")
						.setParameter("organizationId", demoWorkspace)
						.executeUpdate();
			}
			return null;
		});
		setPolicy(demoToken("ADMIN"), "HIGH", 5, 60);

		demoDataSeeder.run(null);

		String admin = demoToken("ADMIN");
		assertThat(search(admin).path("totalElements").asLong()).isEqualTo(VISIBLE_TICKETS);
		mockMvc.perform(get("/sla/policies").header(HttpHeaders.AUTHORIZATION, bearer(admin)))
				.andExpect(jsonPath("$.length()").value(4))
				.andExpect(jsonPath("$[?(@.priority == 'HIGH')].firstResponseMinutes").value(120));
		mockMvc.perform(get("/project/allProjects").header(HttpHeaders.AUTHORIZATION, bearer(admin)))
				.andExpect(jsonPath("$.length()").value(3));
	}

	@Test
	void demoLoginNeedsAKnownRole() throws Exception {
		mockMvc.perform(post("/auth/demo").contentType(JSON).content("{}"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(post("/auth/demo").contentType(JSON).content("{\"role\":\"ROOT\"}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void guardrailsKeepTheDemoUsableForTheNextVisitor() throws Exception {
		String admin = demoToken("ADMIN");
		String customer = demoToken("USER");
		long customerId = json(mockMvc.perform(get("/user/me").header(HttpHeaders.AUTHORIZATION, bearer(customer)))
				.andReturn()).path("id").asLong();

		Map<String, Object> newUser = new LinkedHashMap<>();
		newUser.put("username", unique("intruder"));
		newUser.put("email", unique("intruder") + "@example.com");
		newUser.put("password", PASSWORD);
		newUser.put("role", "ADMIN");
		mockMvc.perform(post("/user/admin/createUser").header(HttpHeaders.AUTHORIZATION, bearer(admin))
						.contentType(JSON).content(objectMapper.writeValueAsString(newUser)))
				.andExpect(status().isForbidden());

		Map<String, Object> rename = new LinkedHashMap<>();
		rename.put("username", DemoAccounts.CUSTOMER);
		rename.put("email", "taken-over@example.com");
		rename.put("phone", "0600000000");
		mockMvc.perform(put("/user/" + customerId).header(HttpHeaders.AUTHORIZATION, bearer(customer))
						.contentType(JSON).content(objectMapper.writeValueAsString(rename)))
				.andExpect(status().isForbidden());
		mockMvc.perform(put("/user/" + customerId).header(HttpHeaders.AUTHORIZATION, bearer(admin))
						.contentType(JSON).content(objectMapper.writeValueAsString(rename)))
				.andExpect(status().isForbidden());

		Map<String, Object> join = new LinkedHashMap<>();
		join.put("username", unique("visitor"));
		join.put("email", unique("visitor") + "@example.com");
		join.put("password", PASSWORD);
		join.put("orgSlug", OrganizationService.DEMO_SLUG);
		mockMvc.perform(post("/auth/register").contentType(JSON).content(objectMapper.writeValueAsString(join)))
				.andExpect(status().isForbidden());

		long ticket = tickets(search(admin)).get(0).path("id").asLong();
		mockMvc.perform(delete("/ticket/DeleteTicket/" + ticket).param("hard", "true")
						.header(HttpHeaders.AUTHORIZATION, bearer(admin)))
				.andExpect(status().isForbidden());
		mockMvc.perform(delete("/ticket/DeleteTicket/" + ticket).header(HttpHeaders.AUTHORIZATION, bearer(admin)))
				.andExpect(status().isNoContent());
		createTicketWithPriority(customer, "Visitor's own ticket", "LOW", projectId(admin));
	}

	@Test
	void resetRestoresTheStoryAndLeavesOtherWorkspacesAlone() throws Exception {
		Long outsiderWorkspace = organizationId(unique("real-customer"));
		String outsider = tokenForRole(Role.USER, outsiderWorkspace);
		long outsiderProject = createProjectEntity(outsiderWorkspace).getId();
		long outsiderTicket = createTicketId(outsider, "Real customer's ticket", outsiderProject);

		String admin = demoToken("ADMIN");
		createTicketWithPriority(demoToken("USER"), "Visitor ticket", "LOW", projectId(admin));
		assertThat(search(admin).path("totalElements").asLong()).isEqualTo(VISIBLE_TICKETS + 1);

		assertThat(demoDataSeeder.reset()).isTrue();

		assertThat(search(admin).path("totalElements").asLong()).isEqualTo(VISIBLE_TICKETS);
		mockMvc.perform(get("/ticket/TicketDetails/" + outsiderTicket).header(HttpHeaders.AUTHORIZATION, bearer(outsider)))
				.andExpect(status().isOk());
	}

	@Test
	void resetRefusesToWipeAWorkspaceWithRealCustomers() throws Exception {
		Long demoWorkspace = organizationId(OrganizationService.DEMO_SLUG);
		User realCustomer = createUserEntity(unique("real"), Role.USER, demoWorkspace);
		String admin = demoToken("ADMIN");
		long realTicket = createTicketId(login(realCustomer.getUsername()), "Real data", projectId(admin));
		try {
			assertThat(demoDataSeeder.reset()).isFalse();
			assertThat(asSystem(() -> ticketRepository.findById(realTicket))).isPresent();
			assertThat(search(admin).path("totalElements").asLong()).isEqualTo(VISIBLE_TICKETS + 1);
		} finally {
			asSystem(() -> {
				ticketEventRepository.deleteByTicketId(realTicket);
				ticketRepository.deleteById(realTicket);
				return null;
			});
		}
	}

	private String demoToken(String role) throws Exception {
		return json(mockMvc.perform(post("/auth/demo").contentType(JSON).content("{\"role\":\"" + role + "\"}"))
				.andExpect(status().isOk())
				.andReturn()).path("token").asText();
	}

	private JsonNode search(String token) throws Exception {
		return json(mockMvc.perform(get("/ticket/search").param("size", "100")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andReturn());
	}

	private long projectId(String token) throws Exception {
		return json(mockMvc.perform(get("/project/allProjects").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andReturn()).get(0).path("id").asLong();
	}

	private static List<JsonNode> tickets(JsonNode pageOrList) {
		JsonNode array = pageOrList.has("content") ? pageOrList.path("content") : pageOrList;
		return StreamSupport.stream(array.spliterator(), false).toList();
	}

	private static JsonNode byTitle(List<JsonNode> tickets, String title) {
		return tickets.stream()
				.filter(ticket -> title.equals(ticket.path("title").asText()))
				.findFirst()
				.orElseThrow(() -> new AssertionError("No ticket titled '" + title + "'"));
	}
}
