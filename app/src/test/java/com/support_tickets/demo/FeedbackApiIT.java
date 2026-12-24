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
class FeedbackApiIT extends ApiTestSupport {

	@Test
	void creatorRatesFinishedTicketOnce() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "rate me", project.getId());
		finish(creatorToken, ticketId);

		mockMvc.perform(post("/ticket/" + ticketId + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"rating\":5,\"comment\":\"great fix\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.rating").value(5))
				.andExpect(jsonPath("$.ticketId").value(ticketId))
				.andExpect(jsonPath("$.createdByName").exists());

		mockMvc.perform(post("/ticket/" + ticketId + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"rating\":4}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409));

		mockMvc.perform(get("/ticket/TicketDetails/" + ticketId)
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.rating").value(5));
	}

	@Test
	void nonCreatorCannotRate() throws Exception {
		String creatorToken = registerAndLogin();
		String otherToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "not yours", project.getId());
		finish(creatorToken, ticketId);

		mockMvc.perform(post("/ticket/" + ticketId + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(otherToken))
						.contentType(JSON)
						.content("{\"rating\":5}"))
				.andExpect(status().isNotFound());

		mockMvc.perform(post("/ticket/" + ticketId + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(staffToken()))
						.contentType(JSON)
						.content("{\"rating\":5}"))
				.andExpect(status().isForbidden());
	}

	@Test
	void ratingOutsideOneToFiveReturns400() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();

		long high = createTicketId(creatorToken, "rating high", project.getId());
		finish(creatorToken, high);
		mockMvc.perform(post("/ticket/" + high + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"rating\":6}"))
				.andExpect(status().isBadRequest());

		long low = createTicketId(creatorToken, "rating low", project.getId());
		finish(creatorToken, low);
		mockMvc.perform(post("/ticket/" + low + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"rating\":0}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void feedbackOnOpenTicketReturns400() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "still open", project.getId());

		mockMvc.perform(post("/ticket/" + ticketId + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"rating\":4}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void missingRatingReturns400() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "no rating", project.getId());
		finish(creatorToken, ticketId);

		mockMvc.perform(post("/ticket/" + ticketId + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"comment\":\"no stars\"}"))
				.andExpect(status().isBadRequest());
	}

	private void finish(String token, long ticketId) throws Exception {
		mockMvc.perform(patch("/ticket/" + ticketId + "/status")
						.header(HttpHeaders.AUTHORIZATION, bearer(staffToken()))
						.contentType(JSON)
						.content("{\"status\":\"FINISHED\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.resolvedAt").exists());
	}
}
