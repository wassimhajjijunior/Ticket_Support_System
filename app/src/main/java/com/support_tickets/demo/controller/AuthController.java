package com.support_tickets.demo.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.support_tickets.demo.dto.JwtResponse;
import com.support_tickets.demo.dto.LoginRequest;
import com.support_tickets.demo.dto.UserRegisterDto;
import com.support_tickets.demo.dto.WorkspaceSignupDto;
import com.support_tickets.demo.service.AuthService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/auth")
public class AuthController {

	private final AuthService authService;

	public AuthController(AuthService authService) {
		this.authService = authService;
	}

	@PostMapping("/register")
	public String register(@Valid @RequestBody UserRegisterDto userDto) {
		return authService.register(userDto);
	}

	@PostMapping("/signup-workspace")
	public ResponseEntity<JwtResponse> signupWorkspace(@Valid @RequestBody WorkspaceSignupDto signup) {
		return ResponseEntity.status(HttpStatus.CREATED).body(authService.signupWorkspace(signup));
	}

	/**
	 * With server.forward-headers-strategy=native, getRemoteAddr() is the first X-Forwarded-For hop
	 * that is not a private-network proxy. Behind ALB alone that is the client; behind CloudFront it
	 * is the edge, which the AWS deployment resolves via CloudFront-Viewer-Address.
	 */
	@PostMapping("/login")
	public JwtResponse login(@Valid @RequestBody LoginRequest loginRequest, HttpServletRequest request) {
		return authService.login(loginRequest, request.getRemoteAddr());
	}
}
