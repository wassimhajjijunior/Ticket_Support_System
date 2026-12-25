package com.support_tickets.demo.service;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.support_tickets.demo.dto.JwtResponse;
import com.support_tickets.demo.dto.LoginRequest;
import com.support_tickets.demo.dto.UserRegisterDto;
import com.support_tickets.demo.dto.WorkspaceSignupDto;
import com.support_tickets.demo.entity.Organization;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.exception.DuplicateResourceException;
import com.support_tickets.demo.exception.EntityNotFoundException;
import com.support_tickets.demo.repository.OrganizationRepository;
import com.support_tickets.demo.repository.UserRepository;
import com.support_tickets.demo.livedemo.DemoGuard;
import com.support_tickets.demo.security.AppUserPrincipal;
import com.support_tickets.demo.security.JwtUtil;
import com.support_tickets.demo.security.LoginRateLimiter;
import com.support_tickets.demo.security.SystemTenant;

/**
 * Everything that happens before a workspace is known: sign-up, joining a workspace, login.
 * Those flows read and write across workspaces, so they run through {@link SystemTenant}.
 */
@Service
public class AuthService {

	private final AuthenticationManager authenticationManager;
	private final UserRepository userRepository;
	private final OrganizationRepository organizationRepository;
	private final OrganizationService organizationService;
	private final PasswordEncoder passwordEncoder;
	private final JwtUtil jwtUtil;
	private final SystemTenant systemTenant;
	private final LoginRateLimiter loginRateLimiter;
	private final DemoGuard demoGuard;

	public AuthService(AuthenticationManager authenticationManager,
			UserRepository userRepository,
			OrganizationRepository organizationRepository,
			OrganizationService organizationService,
			PasswordEncoder passwordEncoder,
			JwtUtil jwtUtil,
			SystemTenant systemTenant,
			LoginRateLimiter loginRateLimiter,
			DemoGuard demoGuard) {
		this.demoGuard = demoGuard;
		this.authenticationManager = authenticationManager;
		this.userRepository = userRepository;
		this.organizationRepository = organizationRepository;
		this.organizationService = organizationService;
		this.passwordEncoder = passwordEncoder;
		this.jwtUtil = jwtUtil;
		this.systemTenant = systemTenant;
		this.loginRateLimiter = loginRateLimiter;
	}

	/** A customer joins an existing workspace through its portal link. */
	public String register(UserRegisterDto userDto) {
		demoGuard.requireNotDemoSignup(userDto.getOrgSlug());
		systemTenant.run(() -> {
			Organization organization = organizationRepository
					.findBySlug(OrganizationService.normalizeSlugInput(userDto.getOrgSlug()))
					.orElseThrow(() -> new EntityNotFoundException(
							"Workspace '" + userDto.getOrgSlug() + "' not found"));
			ensureCredentialsAvailable(userDto.getUsername(), userDto.getEmail());

			User user = new User();
			user.setUsername(userDto.getUsername());
			user.setEmail(userDto.getEmail());
			user.setPassword(passwordEncoder.encode(userDto.getPassword()));
			user.setPhone(userDto.getPhone());
			user.setProfileImagePath(userDto.getProfileImagePath());
			user.setRole(Role.USER);
			user.setOrganizationId(organization.getId());
			userRepository.save(user);
		});
		return "User Registered Successfully";
	}

	/** A visitor creates their own workspace and becomes its first admin. */
	public JwtResponse signupWorkspace(WorkspaceSignupDto dto) {
		User admin = systemTenant.call(() -> {
			ensureCredentialsAvailable(dto.username(), dto.email());
			Organization organization = organizationService.createWorkspace(dto.companyName());

			User user = new User();
			user.setUsername(dto.username().trim());
			user.setEmail(dto.email().trim());
			user.setPassword(passwordEncoder.encode(dto.password()));
			user.setRole(Role.ADMIN);
			user.setOrganizationId(organization.getId());
			return userRepository.save(user);
		});
		return new JwtResponse(jwtUtil.generateToken(AppUserPrincipal.from(admin)));
	}

	public JwtResponse login(LoginRequest loginRequest, String clientIp) {
		String limiterKey = loginRateLimiter.key(loginRequest.getUsername(), clientIp);
		loginRateLimiter.checkAllowed(limiterKey);

		Authentication authentication;
		try {
			authentication = authenticationManager.authenticate(
					new UsernamePasswordAuthenticationToken(
							loginRequest.getUsername(),
							loginRequest.getPassword()));
		} catch (AuthenticationException ex) {
			loginRateLimiter.recordFailure(limiterKey);
			throw ex;
		}
		loginRateLimiter.reset(limiterKey);

		UserDetails userDetails = (UserDetails) authentication.getPrincipal();
		return new JwtResponse(jwtUtil.generateToken(userDetails));
	}

	private void ensureCredentialsAvailable(String username, String email) {
		if (userRepository.existsByUsername(username.trim())) {
			throw new DuplicateResourceException("Username '" + username + "' is already taken");
		}
		if (userRepository.existsByEmail(email.trim())) {
			throw new DuplicateResourceException("Email '" + email + "' is already registered");
		}
	}
}
