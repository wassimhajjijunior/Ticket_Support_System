package com.support_tickets.demo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record WorkspaceSignupDto(
		@NotBlank(message = "companyName must not be blank")
		@Size(min = 2, max = 120, message = "companyName must be between 2 and 120 characters")
		String companyName,

		@NotBlank(message = "username must not be blank")
		@Size(min = 3, max = 60, message = "username must be between 3 and 60 characters")
		String username,

		@NotBlank(message = "email must not be blank")
		@Email(message = "email must be valid")
		@Size(max = 255, message = "email must be at most 255 characters")
		String email,

		@NotBlank(message = "password must not be blank")
		@Size(min = 8, max = 255, message = "password must be between 8 and 255 characters")
		String password) {
}
