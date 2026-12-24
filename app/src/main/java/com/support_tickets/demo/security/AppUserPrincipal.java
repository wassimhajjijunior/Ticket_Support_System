package com.support_tickets.demo.security;

import java.util.Collection;
import java.util.List;

import org.springframework.security.core.CredentialsContainer;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;

/**
 * The authenticated user as Spring Security sees it. Carries the workspace id so the
 * {@link TenantResolver} can scope every query without another database round trip.
 */
public final class AppUserPrincipal implements UserDetails, CredentialsContainer {

	private final Long id;
	private final String username;
	private final Long organizationId;
	private final Role role;
	private String password;

	private AppUserPrincipal(Long id, String username, String password, Long organizationId, Role role) {
		this.id = id;
		this.username = username;
		this.password = password;
		this.organizationId = organizationId;
		this.role = role;
	}

	public static AppUserPrincipal from(User user) {
		Role role = user.getRole() != null ? user.getRole() : Role.USER;
		return new AppUserPrincipal(user.getId(), user.getUsername(), user.getPassword(),
				user.getOrganizationId(), role);
	}

	public Long id() {
		return id;
	}

	public Long organizationId() {
		return organizationId;
	}

	public Role role() {
		return role;
	}

	@Override
	public Collection<? extends GrantedAuthority> getAuthorities() {
		return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
	}

	@Override
	public String getPassword() {
		return password;
	}

	@Override
	public String getUsername() {
		return username;
	}

	@Override
	public void eraseCredentials() {
		password = null;
	}
}
