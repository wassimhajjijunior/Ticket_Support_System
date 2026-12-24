package com.support_tickets.demo.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import com.support_tickets.demo.exception.TooManyRequestsException;

class LoginRateLimiterTest {

	private final MutableClock clock = new MutableClock(Instant.parse("2026-12-24T10:00:00Z"));
	private final LoginRateLimiter limiter = new LoginRateLimiter(3, Duration.ofMinutes(15), clock);
	private final String key = limiter.key("  Alice ", "10.0.0.1");

	@Test
	void keyIsCaseAndWhitespaceInsensitiveOnUsername() {
		assertThat(limiter.key("alice", "10.0.0.1")).isEqualTo(key);
		assertThat(limiter.key("alice", "10.0.0.2")).isNotEqualTo(key);
	}

	@Test
	void blocksAfterMaxFailuresWithRetryAfterUntilWindowEnds() {
		recordFailures(3);
		clock.advance(Duration.ofMinutes(5));

		assertThatThrownBy(() -> limiter.checkAllowed(key))
				.isInstanceOf(TooManyRequestsException.class)
				.satisfies(ex -> assertThat(((TooManyRequestsException) ex).getRetryAfterSeconds())
						.isEqualTo(Duration.ofMinutes(10).toSeconds()));
	}

	@Test
	void windowExpiryAndSuccessfulLoginBothClearTheCounter() {
		recordFailures(3);
		clock.advance(Duration.ofMinutes(15));
		assertThatCode(() -> limiter.checkAllowed(key)).doesNotThrowAnyException();

		recordFailures(3);
		limiter.reset(key);
		assertThatCode(() -> limiter.checkAllowed(key)).doesNotThrowAnyException();
	}

	private void recordFailures(int count) {
		for (int i = 0; i < count; i++) {
			limiter.recordFailure(key);
		}
	}

	private static final class MutableClock extends Clock {
		private Instant now;

		MutableClock(Instant start) {
			this.now = start;
		}

		void advance(Duration duration) {
			now = now.plus(duration);
		}

		@Override
		public Instant instant() {
			return now;
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}
	}
}
