package com.support_tickets.demo;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;

import com.support_tickets.demo.entity.Project;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReopenApiIT extends ApiTestSupport {

	@Test
	void creatorReopensFinishedTicketAndEventIsWritten() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "reopen me", project.getId());
		finish(creatorToken, ticketId);

		mockMvc.perform(post("/ticket/" + ticketId + "/reopen")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"reason\":\"the bug is back\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("OPEN"))
				.andExpect(jsonPath("$.reopenedCount").value(1))
				.andExpect(jsonPath("$.resolvedAt").doesNotExist());

		mockMvc.perform(get("/ticket/" + ticketId + "/events")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.eventType == 'REOPENED')]").exists())
				.andExpect(jsonPath("$[?(@.eventType == 'STATUS_CHANGED' && @.toValue == 'FINISHED')]").exists());
	}

	@Test
	void nonOwnerUserCannotReopen() throws Exception {
		String creatorToken = registerAndLogin();
		String otherToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "not their ticket", project.getId());
		finish(creatorToken, ticketId);

		mockMvc.perform(post("/ticket/" + ticketId + "/reopen")
						.header(HttpHeaders.AUTHORIZATION, bearer(otherToken))
						.contentType(JSON)
						.content("{\"reason\":\"nope\"}"))
				.andExpect(status().isNotFound());
	}

	@Test
	void reopeningOpenTicketReturns400() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "still open", project.getId());

		mockMvc.perform(post("/ticket/" + ticketId + "/reopen")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{}"))
				.andExpect(status().isBadRequest());
	}

	private void finish(String token, long ticketId) throws Exception {
		mockMvc.perform(patch("/ticket/" + ticketId + "/status")
						.header(HttpHeaders.AUTHORIZATION, bearer(staffToken()))
						.contentType(JSON)
						.content("{\"status\":\"FINISHED\"}"))
				.andExpect(status().isOk());
	}
}
