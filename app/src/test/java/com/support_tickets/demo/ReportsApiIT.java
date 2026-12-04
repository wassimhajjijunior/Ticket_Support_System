package com.support_tickets.demo;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;

import com.support_tickets.demo.entity.Role;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:reportsdb;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReportsApiIT extends ApiTestSupport {

	@Test
	void reportsAreZeroFilledOnEmptyDatabase() throws Exception {
		String agentToken = tokenForRole(Role.AGENT);

		mockMvc.perform(get("/ticket/reports")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.slaCompliance.URGENT").value(0.0))
				.andExpect(jsonPath("$.slaCompliance.HIGH").value(0.0))
				.andExpect(jsonPath("$.slaCompliance.MEDIUM").value(0.0))
				.andExpect(jsonPath("$.slaCompliance.LOW").value(0.0))
				.andExpect(jsonPath("$.avgFirstResponseMinutes").value(0.0))
				.andExpect(jsonPath("$.avgResolutionMinutes").value(0.0))
				.andExpect(jsonPath("$.openPerAgent.length()").value(1))
				.andExpect(jsonPath("$.openPerAgent[0].open").value(0))
				.andExpect(jsonPath("$.backlogAgeing.length()").value(4))
				.andExpect(jsonPath("$.backlogAgeing[0].bucket").value("0-1d"))
				.andExpect(jsonPath("$.backlogAgeing[0].count").value(0))
				.andExpect(jsonPath("$.csatAverage").value(0.0))
				.andExpect(jsonPath("$.csatResponses").value(0));
	}

	@Test
	void reportsAreStaffOnly() throws Exception {
		String userToken = registerAndLogin();

		mockMvc.perform(get("/ticket/reports")
						.header(HttpHeaders.AUTHORIZATION, bearer(userToken)))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.status").value(403));
	}
}
