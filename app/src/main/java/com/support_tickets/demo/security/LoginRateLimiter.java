package com.support_tickets.demo.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.support_tickets.demo.exception.TooManyRequestsException;

/**
 * Fixed-window limit on failed sign-ins per (username, client IP).
 *
 * In-memory on purpose: one map per API instance. With N replicas an attacker gets up to
 * N x maxFailures attempts per window, which is still a hard ceiling against password
 * guessing. A shared store (Redis) is the upgrade path if that ever matters.
 */
@Component
public class LoginRateLimiter {

	private static final int EVICTION_THRESHOLD = 10_000;

	private final int maxFailures;
	private final Duration window;
	private final Clock clock;
	private final ConcurrentHashMap<String, Window> failures = new ConcurrentHashMap<>();

	@Autowired
	public LoginRateLimiter(
			@Value("${app.security.login.max-failures:5}") int maxFailures,
			@Value("${app.security.login.window:PT15M}") Duration window) {
		this(maxFailures, window, Clock.systemUTC());
	}

	LoginRateLimiter(int maxFailures, Duration window, Clock clock) {
		this.maxFailures = maxFailures;
		this.window = window;
		this.clock = clock;
	}

	public String key(String username, String clientIp) {
		String normalized = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
		return normalized + "|" + clientIp;
	}

	public void checkAllowed(String key) {
		Instant now = clock.instant();
		Window current = failures.get(key);
		if (current != null && !current.expired(now, window) && current.count() >= maxFailures) {
			long retryAfter = Math.max(1, Duration.between(now, current.start().plus(window)).toSeconds());
			throw new TooManyRequestsException(
					"Too many failed sign-in attempts. Try again in " + ((retryAfter + 59) / 60) + " minute(s).",
					retryAfter);
		}
	}

	public void recordFailure(String key) {
		Instant now = clock.instant();
		failures.compute(key, (k, current) -> current == null || current.expired(now, window)
				? new Window(now, 1)
				: new Window(current.start(), current.count() + 1));
		if (failures.size() > EVICTION_THRESHOLD) {
			failures.entrySet().removeIf(entry -> entry.getValue().expired(now, window));
		}
	}

	public void reset(String key) {
		failures.remove(key);
	}

	private record Window(Instant start, int count) {
		boolean expired(Instant now, Duration window) {
			return !now.isBefore(start.plus(window));
		}
	}
}
