package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.JsonNode;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.repository.TicketRepository;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AgentQueueApiIT extends ApiTestSupport {

	@Autowired
	private TicketRepository ticketRepository;

	@Test
	void claimQueueOrderingAndConflicts() throws Exception {
		String adminToken = tokenForRole(Role.ADMIN);
		setPolicy(adminToken, "URGENT", 30, 60);
		setPolicy(adminToken, "LOW", 1440, 7200);

		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();

		long urgentId = json(createTicketWithPriority(creatorToken, "urgent", "URGENT", project.getId()))
				.path("id").asLong();
		long lowId = json(createTicketWithPriority(creatorToken, "low", "LOW", project.getId()))
				.path("id").asLong();
		unassign(urgentId);
		unassign(lowId);

		String agentA = tokenForRole(Role.AGENT);
		String agentB = tokenForRole(Role.AGENT);

		mockMvc.perform(post("/ticket/" + urgentId + "/claim")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.assignedToId").isNumber());

		mockMvc.perform(post("/ticket/" + lowId + "/claim")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentA)))
				.andExpect(status().isOk());

		mockMvc.perform(post("/ticket/" + urgentId + "/claim")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentA)))
				.andExpect(status().isOk());

		mockMvc.perform(post("/ticket/" + urgentId + "/claim")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentB)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409));

		MvcResult queue = mockMvc.perform(get("/ticket/myQueue")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentA)))
				.andExpect(status().isOk())
				.andReturn();
		JsonNode queueBody = json(queue);
		assertThat(queueBody.get(0).path("id").asLong()).isEqualTo(urgentId);
		assertThat(queueBody.get(1).path("id").asLong()).isEqualTo(lowId);

		long unassignedId = json(createTicketWithPriority(creatorToken, "nobody", "LOW", project.getId()))
				.path("id").asLong();
		unassign(unassignedId);

		mockMvc.perform(get("/ticket/myQueue")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + unassignedId + ")]").isEmpty());
	}

	private void unassign(long ticketId) {
		asSystem(() -> {
			Ticket ticket = ticketRepository.findById(ticketId).orElseThrow();
			ticket.setAssignedTo(null);
			ticket.setAssignedBy(null);
			return ticketRepository.saveAndFlush(ticket);
		});
	}
}
