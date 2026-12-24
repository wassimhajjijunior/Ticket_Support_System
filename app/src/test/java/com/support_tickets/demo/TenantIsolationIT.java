package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.TicketRepository;

/**
 * Workspace A and workspace B share one database. Nothing B's staff can call may reveal or
 * change A's data, and the answer for A's ticket ids must be the same 404 as for ids that
 * do not exist at all.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TenantIsolationIT extends ApiTestSupport {

	@Autowired
	private TicketRepository ticketRepository;

	private Long orgA;
	private Long orgB;
	private User agentA;
	private User requesterA;
	private Project projectA;
	private long ticketA;
	private String requesterTokenA;
	private String adminTokenA;
	private String agentTokenB;
	private String adminTokenB;

	@BeforeEach
	void twoWorkspaces() throws Exception {
		orgA = organizationId(unique("org-a"));
		orgB = organizationId(unique("org-b"));

		agentA = createUserEntity(unique("agent_a"), Role.AGENT, orgA);
		requesterA = createUserEntity(unique("user_a"), Role.USER, orgA);
		requesterTokenA = login(requesterA.getUsername());
		adminTokenA = tokenForRole(Role.ADMIN, orgA);
		agentTokenB = tokenForRole(Role.AGENT, orgB);
		adminTokenB = tokenForRole(Role.ADMIN, orgB);

		projectA = createProjectEntity(orgA);
		ticketA = createTicketId(requesterTokenA, "Workspace A secret", projectA.getId());
	}

	@Test
	void ticketsOfAnotherWorkspaceLookLikeTheyDoNotExist() throws Exception {
		MockHttpServletRequestBuilder[] probes = {
				get("/ticket/TicketDetails/" + ticketA),
				get("/ticket/" + ticketA + "/comments"),
				get("/ticket/" + ticketA + "/events"),
				post("/ticket/" + ticketA + "/comments").contentType(JSON).content("{\"content\":\"hi\"}"),
				put("/ticket/TicketUpdate/" + ticketA).contentType(JSON).content(objectMapper.writeValueAsString(
						ticketBody("defaced", projectA.getId()))),
				patch("/ticket/" + ticketA + "/status").contentType(JSON).content("{\"status\":\"FINISHED\"}"),
				patch("/ticket/" + ticketA + "/assign").contentType(JSON).content("{\"assigneeId\":null}"),
				post("/ticket/" + ticketA + "/claim"),
				post("/ticket/" + ticketA + "/reopen"),
				delete("/ticket/DeleteTicket/" + ticketA),
		};
		for (MockHttpServletRequestBuilder probe : probes) {
			mockMvc.perform(probe.header(HttpHeaders.AUTHORIZATION, bearer(adminTokenB)))
					.andExpect(status().isNotFound());
		}

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketA)
						.header(HttpHeaders.AUTHORIZATION, bearer(requesterTokenA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Workspace A secret"))
				.andExpect(jsonPath("$.archived").value(false))
				.andExpect(jsonPath("$.status").value("OPEN"));
	}

	@Test
	void listsAndPickersOnlyShowOwnWorkspace() throws Exception {
		mockMvc.perform(get("/ticket/allTickets").header(HttpHeaders.AUTHORIZATION, bearer(agentTokenB)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
		mockMvc.perform(get("/user/all").header(HttpHeaders.AUTHORIZATION, bearer(adminTokenB)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + requesterA.getId() + ")]").isEmpty());
		mockMvc.perform(get("/user/agents").header(HttpHeaders.AUTHORIZATION, bearer(adminTokenB)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + agentA.getId() + ")]").isEmpty());
		mockMvc.perform(get("/project/allProjects").header(HttpHeaders.AUTHORIZATION, bearer(adminTokenB)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + projectA.getId() + ")]").isEmpty());
		mockMvc.perform(get("/ticket/stats").header(HttpHeaders.AUTHORIZATION, bearer(adminTokenB)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.total").value(0));
		mockMvc.perform(get("/ticket/reports").header(HttpHeaders.AUTHORIZATION, bearer(adminTokenB)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.openPerAgent[?(@.agentId == " + agentA.getId() + ")]").isEmpty());
	}

	@Test
	void ticketAutoAssignmentOnlyPicksAgentsOfTheSameWorkspace() throws Exception {
		createUserEntity(unique("agent_b"), Role.AGENT, orgB);

		for (int i = 0; i < 3; i++) {
			mockMvc.perform(get("/ticket/TicketDetails/" + createTicketId(requesterTokenA, "auto " + i,
							projectA.getId()))
							.header(HttpHeaders.AUTHORIZATION, bearer(requesterTokenA)))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.assignedToId").value(agentA.getId()));
		}
	}

	@Test
	void crossWorkspaceReferencesInRequestBodiesAreRejected() throws Exception {
		User agentB = createUserEntity(unique("agent_b"), Role.AGENT, orgB);
		Project projectB = createProjectEntity(orgB);

		mockMvc.perform(patch("/ticket/" + ticketA + "/assign")
						.header(HttpHeaders.AUTHORIZATION, bearer(adminTokenA))
						.contentType(JSON)
						.content("{\"assigneeId\":" + agentB.getId() + "}"))
				.andExpect(status().isNotFound());

		mockMvc.perform(post("/ticket/create")
						.header(HttpHeaders.AUTHORIZATION, bearer(requesterTokenA))
						.contentType(JSON)
						.content(objectMapper.writeValueAsString(ticketBody("into B", projectB.getId()))))
				.andExpect(status().isNotFound());
	}

	@Test
	void slaPoliciesArePerWorkspace() throws Exception {
		setPolicy(adminTokenA, "HIGH", 111, 999);
		setPolicy(adminTokenB, "HIGH", 5, 60);

		mockMvc.perform(get("/sla/policies").header(HttpHeaders.AUTHORIZATION, bearer(adminTokenA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.priority == 'HIGH')].firstResponseMinutes").value(111));
	}

	@Test
	void queriesWithoutLoginOrSystemScopeSeeNothing() {
		assertThat(asSystem(() -> ticketRepository.findById(ticketA))).isPresent();
		assertThat(ticketRepository.findById(ticketA)).isEmpty();
		assertThat(ticketRepository.findAll()).isEmpty();
	}

	@Test
	void jobScopedToOneWorkspaceCannotReachAnother() {
		assertThat(systemTenant.callAs(orgA, () -> ticketRepository.findById(ticketA))).isPresent();
		assertThat(systemTenant.callAs(orgB, () -> ticketRepository.findById(ticketA))).isEmpty();
		assertThat(systemTenant.callAs(orgB, () -> ticketRepository.findAll())).isEmpty();

		Project created = systemTenant.callAs(orgB, () -> projectRepository.save(
				Project.builder().name(unique("job-project")).build()));
		assertThat(created.getOrganizationId()).isEqualTo(orgB);

		assertThatThrownBy(() -> systemTenant.callAs(0L, () -> null))
				.isInstanceOf(IllegalArgumentException.class);
	}

	private Map<String, Object> ticketBody(String title, Long projectId) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("title", title);
		body.put("description", "cross tenant probe");
		body.put("priority", "LOW");
		body.put("projectId", projectId);
		return body;
	}
}
