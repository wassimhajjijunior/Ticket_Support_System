package com.support_tickets.demo.livedemo;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.support_tickets.demo.dto.DemoLoginDto;
import com.support_tickets.demo.dto.JwtResponse;

import jakarta.validation.Valid;

/** Exists only in the demo profile: anywhere else {@code POST /auth/demo} is a plain 404. */
@RestController
@RequestMapping("/auth")
@Profile("demo")
public class DemoAuthController {

	private final DemoLoginService demoLoginService;

	public DemoAuthController(DemoLoginService demoLoginService) {
		this.demoLoginService = demoLoginService;
	}

	@PostMapping("/demo")
	public JwtResponse demo(@Valid @RequestBody DemoLoginDto body) {
		return demoLoginService.login(body.role());
	}
}
