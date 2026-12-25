package com.support_tickets.demo;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;

/**
 * The audit of 2026-12-24 found that any requester could read, edit, close, reassign and
 * archive any other requester's ticket. This is that exact matrix, inside one workspace.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TicketOwnershipIT extends ApiTestSupport {

	private String alice;
	private String aliceToken;
	private String malloryToken;
	private long aliceTicket;
	private Project project;

	@BeforeEach
	void aliceOwnsATicket() throws Exception {
		alice = registerThroughApi();
		aliceToken = login(alice);
		malloryToken = registerAndLogin();
		project = createProjectEntity();
		aliceTicket = createTicketId(aliceToken, "Alice's private ticket", project.getId());
	}

	@Test
	void anotherRequesterCannotTouchTheTicket() throws Exception {
		String update = "{\"title\":\"defaced\",\"description\":\"x\",\"priority\":\"LOW\",\"projectId\":"
				+ project.getId() + "}";
		MockHttpServletRequestBuilder[] notFound = {
				get("/ticket/TicketDetails/" + aliceTicket),
				get("/ticket/" + aliceTicket + "/comments"),
				get("/ticket/" + aliceTicket + "/events"),
				post("/ticket/" + aliceTicket + "/comments").contentType(JSON).content("{\"content\":\"hi\"}"),
				put("/ticket/TicketUpdate/" + aliceTicket).contentType(JSON).content(update),
				delete("/ticket/DeleteTicket/" + aliceTicket),
				post("/ticket/" + aliceTicket + "/reopen"),
				post("/ticket/" + aliceTicket + "/feedback").contentType(JSON).content("{\"rating\":1}"),
		};
		for (MockHttpServletRequestBuilder request : notFound) {
			mockMvc.perform(request.header(HttpHeaders.AUTHORIZATION, bearer(malloryToken)))
					.andExpect(status().isNotFound());
		}

		mockMvc.perform(get("/ticket/myTickets").header(HttpHeaders.AUTHORIZATION, bearer(malloryToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + aliceTicket + ")]").isEmpty());
	}

	@Test
	void requestersCannotUseStaffEndpoints() throws Exception {
		MockHttpServletRequestBuilder[] forbidden = {
				get("/ticket/allTickets"),
				get("/ticket/stats"),
				get("/ticket/reports"),
				get("/user/all"),
				get("/user/agents"),
				get("/user/" + alice),
				patch("/ticket/" + aliceTicket + "/status").contentType(JSON).content("{\"status\":\"FINISHED\"}"),
				patch("/ticket/" + aliceTicket + "/assign").contentType(JSON).content("{\"assigneeId\":null}"),
				post("/ticket/" + aliceTicket + "/claim"),
		};
		for (MockHttpServletRequestBuilder request : forbidden) {
			mockMvc.perform(request.header(HttpHeaders.AUTHORIZATION, bearer(malloryToken)))
					.andExpect(status().isForbidden());
		}
	}

	@Test
	void creatorKeepsAccessButCannotActAsStaff() throws Exception {
		mockMvc.perform(get("/ticket/TicketDetails/" + aliceTicket)
						.header(HttpHeaders.AUTHORIZATION, bearer(aliceToken)))
				.andExpect(status().isOk());
		mockMvc.perform(post("/ticket/" + aliceTicket + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(aliceToken))
						.contentType(JSON)
						.content("{\"content\":\"more detail\"}"))
				.andExpect(status().isCreated());
		mockMvc.perform(get("/user/" + alice).header(HttpHeaders.AUTHORIZATION, bearer(aliceToken)))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/ticket/" + aliceTicket + "/status")
						.header(HttpHeaders.AUTHORIZATION, bearer(aliceToken))
						.contentType(JSON)
						.content("{\"status\":\"FINISHED\"}"))
				.andExpect(status().isForbidden());
	}

	@Test
	void staffSeeAndWorkEveryTicketOfTheirWorkspace() throws Exception {
		String agentToken = tokenForRole(Role.AGENT);

		mockMvc.perform(get("/ticket/TicketDetails/" + aliceTicket)
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken)))
				.andExpect(status().isOk());
		mockMvc.perform(patch("/ticket/" + aliceTicket + "/status")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken))
						.contentType(JSON)
						.content("{\"status\":\"EXECUTED\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("EXECUTED"));
	}
}
