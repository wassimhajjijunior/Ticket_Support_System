package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;

/** GET /ticket/search runs in a fresh workspace per test, so counts are exact. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TicketSearchIT extends ApiTestSupport {

	private Long organizationId;
	private User agent;
	private String agentToken;
	private String customerToken;
	private Project web;
	private Project billing;
	private long loginSafari;
	private long invoiceTotal;
	private long darkMode;
	private long loginTimeout;
	private long refundCode;

	@BeforeEach
	void workspaceWithFiveTickets() throws Exception {
		organizationId = organizationId(unique("search"));
		agent = createUserEntity(unique("agent"), Role.AGENT, organizationId);
		agentToken = login(agent.getUsername());
		User customer = createUserEntity(unique("customer"), Role.USER, organizationId);
		customerToken = login(customer.getUsername());
		web = createProjectEntity(organizationId);
		billing = createProjectEntity(organizationId);

		loginSafari = ticket("Login fails on Safari", "HIGH", web);
		invoiceTotal = ticket("Invoice total is wrong", "URGENT", billing);
		darkMode = ticket("Dark mode contrast", "LOW", web);
		loginTimeout = ticket("Login timeout after 5 minutes", "MEDIUM", web);
		refundCode = ticket("Refund 50% with discount_code", "LOW", billing);
	}

	@Test
	void filtersCombine() throws Exception {
		assertThat(ids(search("q", "LOGIN"))).containsExactlyInAnyOrder(loginSafari, loginTimeout);
		assertThat(ids(search("q", "Integration Test"))).hasSize(5);
		assertThat(ids(search("status", "OPEN", "priority", "low"))).containsExactlyInAnyOrder(darkMode, refundCode);
		assertThat(ids(search("projectId", billing.getId().toString()))).containsExactlyInAnyOrder(invoiceTotal, refundCode);
		assertThat(ids(search("projectId", web.getId().toString(), "q", "login", "priority", "HIGH")))
				.containsExactly(loginSafari);
	}

	@Test
	void pagesAreCountedOnTheServer() throws Exception {
		JsonNode first = search("size", "2");
		assertThat(first.path("totalElements").asLong()).isEqualTo(5);
		assertThat(first.path("totalPages").asInt()).isEqualTo(3);
		assertThat(first.path("content")).hasSize(2);

		assertThat(search("size", "2", "page", "2").path("content")).hasSize(1);
		JsonNode beyond = search("size", "2", "page", "9");
		assertThat(beyond.path("content")).isEmpty();
		assertThat(beyond.path("totalElements").asLong()).isEqualTo(5);
	}

	@Test
	void priorityIsSortedBySeverityNotAlphabetically() throws Exception {
		assertThat(priorities(search("sort", "priority,desc")))
				.containsExactly("URGENT", "HIGH", "MEDIUM", "LOW", "LOW");
		assertThat(priorities(search("sort", "priority,asc")))
				.containsExactly("LOW", "LOW", "MEDIUM", "HIGH", "URGENT");
		assertThat(ids(search("sort", "createdAt,asc")).get(0)).isEqualTo(loginSafari);
		assertThat(ids(search()).get(0)).isEqualTo(refundCode);
	}

	@Test
	void textIsLiteralAndTicketNumbersMatch() throws Exception {
		assertThat(ids(search("q", "%"))).containsExactly(refundCode);
		assertThat(ids(search("q", "_"))).containsExactly(refundCode);
		assertThat(ids(search("q", "#" + darkMode))).containsExactly(darkMode);
		assertThat(ids(search("q", String.valueOf(invoiceTotal)))).containsExactly(invoiceTotal);
	}

	@Test
	void assigneeAndStatusFilters() throws Exception {
		mockMvc.perform(patch("/ticket/" + darkMode + "/assign")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken))
						.contentType(JSON)
						.content("{\"assigneeId\":null}"))
				.andExpect(status().isOk());
		mockMvc.perform(patch("/ticket/" + loginSafari + "/status")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken))
						.contentType(JSON)
						.content("{\"status\":\"FINISHED\"}"))
				.andExpect(status().isOk());

		assertThat(ids(search("assignee", "none"))).containsExactly(darkMode);
		assertThat(ids(search("assignee", "me"))).hasSize(4).doesNotContain(darkMode);
		assertThat(ids(search("assignee", agent.getId().toString()))).hasSize(4);
		assertThat(ids(search("status", "OPEN,EXECUTED"))).hasSize(4).doesNotContain(loginSafari);
		assertThat(ids(search("status", "FINISHED"))).containsExactly(loginSafari);
	}

	@Test
	void archivedTicketsAreLeftOut() throws Exception {
		mockMvc.perform(delete("/ticket/DeleteTicket/" + darkMode)
						.header(HttpHeaders.AUTHORIZATION, bearer(customerToken)))
				.andExpect(status().isNoContent());

		assertThat(ids(search())).hasSize(4).doesNotContain(darkMode);
	}

	@Test
	void onlyStaffOfTheSameWorkspaceCanSearch() throws Exception {
		mockMvc.perform(get("/ticket/search").header(HttpHeaders.AUTHORIZATION, bearer(customerToken)))
				.andExpect(status().isForbidden());

		String otherAdmin = tokenForRole(Role.ADMIN, organizationId(unique("other")));
		mockMvc.perform(get("/ticket/search").header(HttpHeaders.AUTHORIZATION, bearer(otherAdmin)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(0));
	}

	@Test
	void invalidParametersAreRejected() throws Exception {
		String[][] invalid = {
				{ "size", "0" }, { "size", "101" }, { "page", "-1" },
				{ "sort", "title" }, { "sort", "createdAt,up" }, { "sort", "createdAt,asc,x" },
				{ "status", "DONE" }, { "priority", "SOON" }, { "assignee", "bob" },
		};
		for (String[] param : invalid) {
			mockMvc.perform(get("/ticket/search").param(param[0], param[1])
							.header(HttpHeaders.AUTHORIZATION, bearer(agentToken)))
					.andExpect(status().isBadRequest());
		}
	}

	private long ticket(String title, String priority, Project project) throws Exception {
		return json(createTicketWithPriority(customerToken, title, priority, project.getId())).path("id").asLong();
	}

	private JsonNode search(String... params) throws Exception {
		MockHttpServletRequestBuilder request = get("/ticket/search")
				.header(HttpHeaders.AUTHORIZATION, bearer(agentToken));
		for (int i = 0; i < params.length; i += 2) {
			request.param(params[i], params[i + 1]);
		}
		MvcResult result = mockMvc.perform(request).andExpect(status().isOk()).andReturn();
		return json(result);
	}

	private List<Long> ids(JsonNode page) {
		List<Long> ids = new ArrayList<>();
		page.path("content").forEach(ticket -> ids.add(ticket.path("id").asLong()));
		return ids;
	}

	private List<String> priorities(JsonNode page) {
		List<String> priorities = new ArrayList<>();
		page.path("content").forEach(ticket -> priorities.add(ticket.path("priority").asText()));
		return priorities;
	}
}
