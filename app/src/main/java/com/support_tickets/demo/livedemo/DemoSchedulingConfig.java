package com.support_tickets.demo.livedemo;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;

/** The nightly demo reset is the only scheduled job, so scheduling only exists in the demo profile. */
@Configuration
@Profile("demo")
@EnableScheduling
class DemoSchedulingConfig {
}
