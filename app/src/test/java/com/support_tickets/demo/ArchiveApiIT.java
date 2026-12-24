package com.support_tickets.demo;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;

import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ArchiveApiIT extends ApiTestSupport {

	@Test
	void deleteArchivesTicket() throws Exception {
		String token = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(token, "archive me", project.getId());

		mockMvc.perform(delete("/ticket/DeleteTicket/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.archived").value(true));

		mockMvc.perform(get("/ticket/allTickets")
						.header(HttpHeaders.AUTHORIZATION, bearer(staffToken())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + ticketId + ")]").isEmpty());

		mockMvc.perform(get("/ticket/myTickets")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + ticketId + ")]").isEmpty());
	}

	@Test
	void hardDeleteRequiresAdmin() throws Exception {
		String userToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(userToken, "hard delete me", project.getId());

		mockMvc.perform(delete("/ticket/DeleteTicket/" + ticketId + "?hard=true")
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken)))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.status").value(403));

		String adminToken = tokenForRole(Role.ADMIN);
		mockMvc.perform(delete("/ticket/DeleteTicket/" + ticketId + "?hard=true")
						.header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404));
	}
}
