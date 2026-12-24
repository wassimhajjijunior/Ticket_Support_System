package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import com.support_tickets.demo.Config.DevDataSeeder;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.repository.ProjectRepository;
import com.support_tickets.demo.repository.UserRepository;
import com.support_tickets.demo.security.SystemTenant;

@SpringBootTest(properties = {
		"spring.datasource.url=jdbc:h2:mem:seederdb;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
		"spring.jpa.show-sql=false",
		"logging.level.org.hibernate.SQL=WARN"
})
@ActiveProfiles({ "dev", "test" })
class DevDataSeederIT {

	@Autowired
	private DevDataSeeder seeder;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private ProjectRepository projectRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private SystemTenant systemTenant;

	@Test
	void seederCreatesBaselineData() {
		assertThat(systemTenant.call(() -> userRepository.findByUsername("admin"))).isNotNull();
		assertThat(systemTenant.call(() -> userRepository.findByUsername("admin")).getRole()).isEqualTo(Role.ADMIN);
		assertThat(systemTenant.call(() -> userRepository.findByRole(Role.AGENT))).hasSize(2);
		assertThat(systemTenant.call(() -> projectRepository.findAll())).hasSize(1);
		assertThat(systemTenant.call(() -> projectRepository.findAll()).get(0).getName()).isEqualTo("Platform");
	}

	@Test
	void seederIsIdempotent() throws Exception {
		long usersBefore = systemTenant.call(() -> userRepository.count());
		long projectsBefore = systemTenant.call(() -> projectRepository.count());

		seeder.run(null);
		seeder.run(null);

		assertThat(systemTenant.call(() -> userRepository.count())).isEqualTo(usersBefore);
		assertThat(systemTenant.call(() -> projectRepository.count())).isEqualTo(projectsBefore);
		assertThat(systemTenant.call(() -> userRepository.findByRole(Role.ADMIN))).hasSize(1);
		assertThat(systemTenant.call(() -> userRepository.findByRole(Role.AGENT))).hasSize(2);
		assertThat(systemTenant.call(() -> projectRepository.findAll())).hasSize(1);
		assertThat(systemTenant.call(() -> projectRepository.findAll()).get(0).getName()).isEqualTo("Platform");
	}

	@Test
	void seededPasswordsAreHashed() {
		User admin = systemTenant.call(() -> userRepository.findByUsername("admin"));
		assertThat(admin.getPassword()).isNotEqualTo("admin123");
		assertThat(passwordEncoder.matches("admin123", admin.getPassword())).isTrue();

		User agent = systemTenant.call(() -> userRepository.findByUsername("agent1"));
		assertThat(passwordEncoder.matches("agent123", agent.getPassword())).isTrue();
	}
}
