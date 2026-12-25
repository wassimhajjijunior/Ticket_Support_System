package com.support_tickets.demo;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.ResultActions;

import com.support_tickets.demo.entity.Role;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LoginRateLimitIT extends ApiTestSupport {

	@Test
	void sixthAttemptIsRefusedEvenWithTheRightPassword() throws Exception {
		String victim = createUserEntity(unique("victim"), Role.USER).getUsername();

		for (int attempt = 1; attempt <= 5; attempt++) {
			attempt(victim, "wrong-" + attempt).andExpect(status().isUnauthorized());
		}

		attempt(victim, PASSWORD)
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(jsonPath("$.status").value(429));
	}

	@Test
	void limitIsPerUsernameAndSuccessResetsIt() throws Exception {
		String bystander = createUserEntity(unique("bystander"), Role.USER).getUsername();
		String forgetful = createUserEntity(unique("forgetful"), Role.USER).getUsername();

		for (int attempt = 1; attempt <= 5; attempt++) {
			attempt(bystander + "_typo", "wrong").andExpect(status().isUnauthorized());
		}
		attempt(bystander, PASSWORD).andExpect(status().isOk());

		for (int attempt = 1; attempt <= 4; attempt++) {
			attempt(forgetful, "wrong").andExpect(status().isUnauthorized());
		}
		attempt(forgetful, PASSWORD).andExpect(status().isOk());
		attempt(forgetful, "wrong").andExpect(status().isUnauthorized());
		attempt(forgetful, PASSWORD).andExpect(status().isOk());
	}

	private ResultActions attempt(String username, String password) throws Exception {
		return mockMvc.perform(post("/auth/login")
				.contentType(JSON)
				.content(objectMapper.writeValueAsString(Map.of("username", username, "password", password))));
	}
}
