package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.JsonNode;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.repository.SlaPolicyRepository;
import com.support_tickets.demo.repository.TicketRepository;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SlaApiIT extends ApiTestSupport {

	@Autowired
	private TicketRepository ticketRepository;

	@Autowired
	private SlaPolicyRepository slaPolicyRepository;

	@Test
	void dueDatesFollowPolicyForEachPriority() throws Exception {
		String adminToken = tokenForRole(Role.ADMIN);
		Priority[] priorities = { Priority.URGENT, Priority.HIGH, Priority.MEDIUM, Priority.LOW };
		int[][] targets = { { 30, 240 }, { 120, 480 }, { 480, 2880 }, { 1440, 7200 } };

		for (int i = 0; i < priorities.length; i++) {
			setPolicy(adminToken, priorities[i].name(), targets[i][0], targets[i][1]);
		}

		String userToken = registerAndLogin();
		Project project = createProjectEntity();

		for (int i = 0; i < priorities.length; i++) {
			MvcResult result = createTicketWithPriority(userToken, "sla " + priorities[i],
					priorities[i].name(), project.getId());
			JsonNode body = json(result);

			LocalDateTime createdAt = LocalDateTime.parse(body.path("createdAt").asText());
			LocalDateTime firstDue = LocalDateTime.parse(body.path("firstResponseDueAt").asText());
			LocalDateTime resolutionDue = LocalDateTime.parse(body.path("resolutionDueAt").asText());

			assertThat(ChronoUnit.MINUTES.between(createdAt, firstDue)).isEqualTo(targets[i][0]);
			assertThat(ChronoUnit.MINUTES.between(createdAt, resolutionDue)).isEqualTo(targets[i][1]);
			assertThat(body.path("firstResponseSlaState").asText()).isEqualTo("ON_TRACK");
			assertThat(body.path("slaState").asText()).isEqualTo("ON_TRACK");
		}
	}

	@Test
	void firstRespondedAtStampedOnlyByAgentPublicComment() throws Exception {
		String adminToken = tokenForRole(Role.ADMIN);
		setPolicy(adminToken, "HIGH", 60, 480);
		String userToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = json(createTicketWithPriority(userToken, "respond me", "HIGH", project.getId()))
				.path("id").asLong();

		String agentToken = tokenForRole(Role.AGENT);

		mockMvc.perform(post("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken))
						.contentType(JSON)
						.content("{\"content\":\"internal note\",\"visibility\":\"INTERNAL\"}"))
				.andExpect(status().isCreated());

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.firstRespondedAt").doesNotExist())
				.andExpect(jsonPath("$.firstResponseSlaState").value("ON_TRACK"));

		mockMvc.perform(post("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken))
						.contentType(JSON)
						.content("{\"content\":\"requester reply\"}"))
				.andExpect(status().isCreated());

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.firstRespondedAt").doesNotExist());

		mockMvc.perform(post("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken))
						.contentType(JSON)
						.content("{\"content\":\"public answer\",\"visibility\":\"PUBLIC\"}"))
				.andExpect(status().isCreated());

		MvcResult details = mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.firstRespondedAt").exists())
				.andExpect(jsonPath("$.firstResponseSlaState").value("MET"))
				.andReturn();

		assertThat(json(details).path("firstRespondedAt").isNull()).isFalse();
	}

	@Test
	void firstResponseStateMovesToAtRiskThenBreached() throws Exception {
		String adminToken = tokenForRole(Role.ADMIN);
		setPolicy(adminToken, "URGENT", 60, 240);
		String userToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = json(createTicketWithPriority(userToken, "sla states", "URGENT", project.getId()))
				.path("id").asLong();

		LocalDateTime now = LocalDateTime.now();
		asSystem(() -> {
			Ticket ticket = ticketRepository.findById(ticketId).orElseThrow();
			ticket.setCreatedAt(now.minusMinutes(3).minusSeconds(30));
			ticket.setFirstResponseDueAt(now.plusSeconds(30));
			ticket.setFirstRespondedAt(null);
			return ticketRepository.saveAndFlush(ticket);
		});

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.firstResponseSlaState").value("AT_RISK"));

		asSystem(() -> {
			Ticket breached = ticketRepository.findById(ticketId).orElseThrow();
			breached.setFirstResponseDueAt(now.minusMinutes(1));
			return ticketRepository.saveAndFlush(breached);
		});

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.firstResponseSlaState").value("BREACHED"));
	}

	@Test
	void slaPoliciesAreReadableAndAdminOnlyToUpdate() throws Exception {
		String adminToken = tokenForRole(Role.ADMIN);
		setPolicy(adminToken, "MEDIUM", 120, 600);

		mockMvc.perform(get("/sla/policies")
						.header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.priority == 'MEDIUM')].firstResponseMinutes").value(120));

		String userToken = registerAndLogin();
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
						.put("/sla/policies/MEDIUM")
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken))
						.contentType(JSON)
						.content("{\"firstResponseMinutes\":5,\"resolutionMinutes\":5}"))
				.andExpect(status().isForbidden());

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
						.put("/sla/policies/BOGUS")
						.header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
						.contentType(JSON)
						.content("{\"firstResponseMinutes\":5,\"resolutionMinutes\":5}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void ticketCreatedWithoutPolicyHasNoDueDates() throws Exception {
		asSystem(() -> {
			slaPolicyRepository.findByOrganizationIdAndPriority(testOrgId(), Priority.LOW)
					.ifPresent(slaPolicyRepository::delete);
			return null;
		});

		String userToken = registerAndLogin();
		Project project = createProjectEntity();

		MvcResult result = createTicketWithPriority(userToken, "no policy", "LOW", project.getId());
		JsonNode body = json(result);
		assertThat(body.path("status").asText()).isEqualTo("OPEN");
		assertThat(body.path("firstResponseDueAt").isNull()).isTrue();
		assertThat(body.path("resolutionDueAt").isNull()).isTrue();
		assertThat(body.path("slaState").isNull()).isTrue();
	}
}
