package com.support_tickets.demo.security;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.UserRepository;

@Service
public class CustomUserDetailsService implements UserDetailsService {

	private final UserRepository userRepository;
	private final SystemTenant systemTenant;

	public CustomUserDetailsService(UserRepository userRepository, SystemTenant systemTenant) {
		this.userRepository = userRepository;
		this.systemTenant = systemTenant;
	}

	/**
	 * Runs before any workspace is known (that is what it is for), so the lookup is a
	 * system-scoped query. Usernames are globally unique, so it can match at most one row.
	 */
	@Override
	public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
		User user = systemTenant.call(() -> userRepository.findByUsername(username));
		if (user == null) {
			throw new UsernameNotFoundException("User not found with username: " + username);
		}
		return AppUserPrincipal.from(user);
	}
}
