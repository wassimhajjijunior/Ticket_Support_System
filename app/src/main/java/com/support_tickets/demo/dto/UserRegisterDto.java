package com.support_tickets.demo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class UserRegisterDto {

	@NotBlank(message = "username must not be blank")
	@Size(max = 255, message = "username must be at most 255 characters")
	private String username;

	@NotBlank(message = "email must not be blank")
	@Email(message = "email must be valid")
	@Size(max = 255, message = "email must be at most 255 characters")
	private String email;

	@NotBlank(message = "password must not be blank")
	@Size(min = 6, max = 255, message = "password must be between 6 and 255 characters")
	private String password;

	@Size(max = 30, message = "phone must be at most 30 characters")
	private String phone;

	private String profileImagePath;

	/** The workspace the customer joins, taken from its portal link (/p/{slug}). */
	@NotBlank(message = "orgSlug must not be blank")
	@Size(max = 48, message = "orgSlug must be at most 48 characters")
	private String orgSlug;
}
