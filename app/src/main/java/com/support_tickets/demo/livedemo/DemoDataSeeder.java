package com.support_tickets.demo.livedemo;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.support_tickets.demo.entity.Comment;
import com.support_tickets.demo.entity.CommentVisibility;
import com.support_tickets.demo.entity.Organization;
import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;
import com.support_tickets.demo.entity.SlaPolicy;
import com.support_tickets.demo.entity.Status;
import com.support_tickets.demo.entity.Ticket;
import com.support_tickets.demo.entity.TicketEvent;
import com.support_tickets.demo.entity.TicketEventType;
import com.support_tickets.demo.entity.TicketFeedback;
import com.support_tickets.demo.entity.User;
import com.support_tickets.demo.livedemo.DemoStories.Story;
import com.support_tickets.demo.repository.CommentRepository;
import com.support_tickets.demo.repository.OrganizationRepository;
import com.support_tickets.demo.repository.ProjectRepository;
import com.support_tickets.demo.repository.SlaPolicyRepository;
import com.support_tickets.demo.repository.TicketEventRepository;
import com.support_tickets.demo.repository.TicketFeedbackRepository;
import com.support_tickets.demo.repository.TicketRepository;
import com.support_tickets.demo.repository.UserRepository;
import com.support_tickets.demo.security.SystemTenant;
import com.support_tickets.demo.service.OrganizationService;
import com.support_tickets.demo.service.SlaDefaults;

/**
 * Fills the "demo" workspace with a believable month of support work, and puts it back every
 * night so each visitor finds the same story.
 *
 * Safety: the reset runs as the demo workspace ({@link SystemTenant#callAs}), its deletes name
 * the workspace explicitly, it never deletes users, and it refuses to run at all if the
 * workspace holds a ticket opened by an account that is not a demo account. A database that
 * still has real data in workspace 1 is therefore never wiped by turning the profile on.
 */
@Component
@Profile("demo")
public class DemoDataSeeder implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

	private static final String ORG_NAME = "Relay Demo";
	private static final long STORY_SEED = 20261224L;
	private static final int OLD_SHARE_PERCENT = 70;

	private final SystemTenant systemTenant;
	private final OrganizationRepository organizationRepository;
	private final UserRepository userRepository;
	private final ProjectRepository projectRepository;
	private final SlaPolicyRepository slaPolicyRepository;
	private final TicketRepository ticketRepository;
	private final CommentRepository commentRepository;
	private final TicketEventRepository ticketEventRepository;
	private final TicketFeedbackRepository ticketFeedbackRepository;
	private final DemoDataCleaner cleaner;
	private final PasswordEncoder passwordEncoder;

	public DemoDataSeeder(SystemTenant systemTenant,
			OrganizationRepository organizationRepository,
			UserRepository userRepository,
			ProjectRepository projectRepository,
			SlaPolicyRepository slaPolicyRepository,
			TicketRepository ticketRepository,
			CommentRepository commentRepository,
			TicketEventRepository ticketEventRepository,
			TicketFeedbackRepository ticketFeedbackRepository,
			DemoDataCleaner cleaner,
			PasswordEncoder passwordEncoder) {
		this.systemTenant = systemTenant;
		this.organizationRepository = organizationRepository;
		this.userRepository = userRepository;
		this.projectRepository = projectRepository;
		this.slaPolicyRepository = slaPolicyRepository;
		this.ticketRepository = ticketRepository;
		this.commentRepository = commentRepository;
		this.ticketEventRepository = ticketEventRepository;
		this.ticketFeedbackRepository = ticketFeedbackRepository;
		this.cleaner = cleaner;
		this.passwordEncoder = passwordEncoder;
	}

	/** First boot fills an empty workspace; a restart keeps what visitors did until the nightly reset. */
	@Override
	public void run(ApplicationArguments args) {
		long organizationId = ensureWorkspaceAndAccounts();
		boolean seeded = systemTenant.callAs(organizationId, () -> {
			if (ticketRepository.count() > 0) {
				return false;
			}
			seedActivity(organizationId);
			return true;
		});
		log.info(seeded ? "Live demo workspace seeded" : "Live demo workspace already has data, kept as is");
	}

	@Scheduled(cron = "${app.demo.reset-cron:0 0 3 * * *}", zone = "UTC")
	public void nightlyReset() {
		reset();
	}

	/** @return false when the reset was refused because the workspace holds non-demo tickets. */
	public boolean reset() {
		long organizationId = ensureWorkspaceAndAccounts();
		long foreignTickets = systemTenant.callAs(organizationId, () -> {
			long foreign = cleaner.countTicketsNotCreatedBy(organizationId, DemoAccounts.usernames());
			if (foreign == 0) {
				cleaner.deleteActivity(organizationId);
				seedActivity(organizationId);
			}
			return foreign;
		});
		if (foreignTickets > 0) {
			log.warn("Live demo reset refused: workspace '{}' holds {} ticket(s) opened by non-demo accounts",
					OrganizationService.DEMO_SLUG, foreignTickets);
			return false;
		}
		log.info("Live demo workspace reset");
		return true;
	}

	private long ensureWorkspaceAndAccounts() {
		return systemTenant.call(() -> {
			Organization organization = organizationRepository.findBySlug(OrganizationService.DEMO_SLUG)
					.orElseGet(() -> organizationRepository.save(Organization.builder()
							.name(ORG_NAME)
							.slug(OrganizationService.DEMO_SLUG)
							.build()));
			for (DemoAccounts.Person person : DemoAccounts.people()) {
				User existing = userRepository.findByUsername(person.username());
				if (existing == null) {
					userRepository.save(User.builder()
							.username(person.username())
							.email(person.email())
							.password(passwordEncoder.encode(unguessableSecret()))
							.role(person.role())
							.organizationId(organization.getId())
							.build());
				} else if (!organization.getId().equals(existing.getOrganizationId())) {
					log.error("Demo account '{}' belongs to another workspace and will not be used",
							person.username());
				}
			}
			return organization.getId();
		});
	}

	/** Must run inside {@code systemTenant.callAs(demo workspace)}. */
	private void seedActivity(long organizationId) {
		Map<String, User> people = new HashMap<>();
		for (String username : DemoAccounts.usernames()) {
			User user = userRepository.findByUsername(username);
			if (user != null) {
				people.put(username, user);
			}
		}
		if (people.size() != DemoAccounts.usernames().size()) {
			log.error("Live demo not seeded: {} of {} demo accounts are missing from the workspace",
					DemoAccounts.usernames().size() - people.size(), DemoAccounts.usernames().size());
			return;
		}

		// Find-or-create, not insert: on a migrated database workspace 1 already holds the SLA
		// policies V2 seeded, and possibly projects, before the demo ever ran.
		Map<String, Project> projects = new HashMap<>();
		for (String name : DemoStories.PROJECTS) {
			projects.put(name, projectRepository.findByOrganizationIdAndName(organizationId, name)
					.orElseGet(() -> projectRepository.save(Project.builder().name(name).build())));
		}
		for (SlaPolicy defaults : SlaDefaults.policiesFor(organizationId)) {
			SlaPolicy policy = slaPolicyRepository
					.findByOrganizationIdAndPriority(organizationId, defaults.getPriority())
					.orElse(defaults);
			policy.setFirstResponseMinutes(defaults.getFirstResponseMinutes());
			policy.setResolutionMinutes(defaults.getResolutionMinutes());
			slaPolicyRepository.save(policy);
		}

		new StoryTeller(people, projects).tell(DemoStories.STORIES);
	}

	private static String unguessableSecret() {
		byte[] bytes = new byte[32];
		new SecureRandom().nextBytes(bytes);
		return Base64.getEncoder().encodeToString(bytes);
	}

	/** Turns each story into a ticket with its comments, events and rating, all backdated. */
	private final class StoryTeller {

		private final Map<String, User> people;
		private final Map<String, Project> projects;
		private final Random random = new Random(STORY_SEED);
		private final LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES);

		StoryTeller(Map<String, User> people, Map<String, Project> projects) {
			this.people = people;
			this.projects = projects;
		}

		void tell(List<Story> stories) {
			int randomTotal = (int) stories.stream().filter(s -> s.plot() == DemoStories.Plot.RANDOM).count();
			int randomIndex = 0;
			for (int i = 0; i < stories.size(); i++) {
				Story story = stories.get(i);
				switch (story.plot()) {
					case RANDOM -> {
						boolean old = randomIndex * 100 < randomTotal * OLD_SHARE_PERCENT;
						long ageMinutes = old ? minutes(3 * 24 * 60, 30 * 24 * 60) : minutes(30, 3 * 24 * 60);
						User customer = i % 4 == 0 ? person(DemoAccounts.CUSTOMER) : otherCustomer();
						randomLifecycle(story, customer, now.minusMinutes(ageMinutes));
						randomIndex++;
					}
					case AT_RISK -> atRisk(story);
					case BREACHED_OPEN -> breachedOpen(story);
					case UNASSIGNED -> unassigned(story);
					case AWAITING_RATING -> awaitingRating(story);
					case REOPENED -> reopened(story);
					case WAITING_FOR_REPLY -> waitingForReply(story);
					case CONVERSATION -> conversation(story);
					case ARCHIVED -> archived(story);
				}
			}
		}

		private void randomLifecycle(Story story, User customer, LocalDateTime createdAt) {
			User agent = weightedAgent();
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(agent, customer, createdAt);

			boolean lateResponse = random.nextDouble() < 0.18;
			long responseTarget = SlaDefaults.firstResponseMinutes(story.priority());
			LocalDateTime respondedAt = createdAt.plusMinutes(
					scaled(responseTarget, lateResponse ? between(1.2, 3.0) : between(0.15, 0.85)));
			if (respondedAt.isAfter(now)) {
				life.save();
				return;
			}
			life.comment(agent, pick(DemoStories.AGENT_REPLIES), CommentVisibility.PUBLIC, respondedAt);
			life.status(Status.EXECUTED, agent, respondedAt);

			boolean lateResolution = random.nextDouble() < 0.2;
			long resolutionTarget = SlaDefaults.resolutionMinutes(story.priority());
			long resolutionMinutes = Math.max(ChronoUnit.MINUTES.between(createdAt, respondedAt) + 30,
					scaled(resolutionTarget, lateResolution ? between(1.1, 2.5) : between(0.3, 0.95)));
			LocalDateTime resolvedAt = createdAt.plusMinutes(resolutionMinutes);
			LocalDateTime conversationEnd = resolvedAt.isBefore(now) ? resolvedAt : now;

			if (random.nextDouble() < 0.5) {
				LocalDateTime at = respondedAt.plusMinutes(minutes(15, 240));
				if (at.isBefore(conversationEnd)) {
					life.comment(customer, pick(DemoStories.CUSTOMER_REPLIES), CommentVisibility.PUBLIC, at);
				}
			}
			if (random.nextDouble() < 0.35) {
				LocalDateTime at = respondedAt.plusMinutes(minutes(5, 60));
				if (at.isBefore(conversationEnd)) {
					life.comment(agent, pick(DemoStories.INTERNAL_NOTES), CommentVisibility.INTERNAL, at);
				}
			}

			boolean stalled = random.nextDouble() < 0.07;
			if (stalled || resolvedAt.isAfter(now)) {
				life.save();
				return;
			}
			life.comment(agent, pick(DemoStories.CLOSING_REPLIES), CommentVisibility.PUBLIC, resolvedAt);
			life.status(Status.FINISHED, agent, resolvedAt);

			if (random.nextDouble() < 0.7) {
				LocalDateTime ratedAt = resolvedAt.plusMinutes(minutes(20, 720));
				if (ratedAt.isBefore(now)) {
					int rating = rating(lateResponse || lateResolution);
					life.rate(customer, rating, feedbackText(rating), ratedAt);
				}
			}
			life.save();
		}

		private void atRisk(Story story) {
			User agent = person(DemoAccounts.AGENT);
			User customer = person("sara.client");
			LocalDateTime createdAt = now.minusMinutes(400);
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(agent, customer, createdAt);
			life.comment(agent, DemoStories.AGENT_REPLIES.get(0), CommentVisibility.PUBLIC, createdAt.plusMinutes(45));
			life.status(Status.EXECUTED, agent, createdAt.plusMinutes(45));
			life.comment(agent, DemoStories.INTERNAL_NOTES.get(0), CommentVisibility.INTERNAL, createdAt.plusMinutes(60));
			life.save();
		}

		private void breachedOpen(Story story) {
			User agent = person(DemoAccounts.AGENT);
			User customer = person("noah.client");
			LocalDateTime createdAt = now.minusMinutes(9 * 60);
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(agent, customer, createdAt);
			life.comment(agent, DemoStories.AGENT_REPLIES.get(4), CommentVisibility.PUBLIC, createdAt.plusMinutes(20));
			life.status(Status.EXECUTED, agent, createdAt.plusMinutes(20));
			life.comment(agent, DemoStories.INTERNAL_NOTES.get(4), CommentVisibility.INTERNAL, createdAt.plusMinutes(50));
			life.comment(customer, DemoStories.CUSTOMER_REPLIES.get(3), CommentVisibility.PUBLIC, createdAt.plusMinutes(180));
			life.save();
		}

		private void unassigned(Story story) {
			long ageMinutes = story.priority() == Priority.URGENT ? 25 : 12;
			new Lifecycle(story, otherCustomer(), now.minusMinutes(ageMinutes)).save();
		}

		private void awaitingRating(Story story) {
			User agent = person("lina.agent");
			User customer = person(DemoAccounts.CUSTOMER);
			LocalDateTime createdAt = now.minusDays(2);
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(agent, customer, createdAt);
			life.comment(agent, DemoStories.AGENT_REPLIES.get(2), CommentVisibility.PUBLIC, createdAt.plusHours(3));
			life.status(Status.EXECUTED, agent, createdAt.plusHours(3));
			LocalDateTime resolvedAt = now.minusHours(20);
			life.comment(agent, DemoStories.CLOSING_REPLIES.get(3), CommentVisibility.PUBLIC, resolvedAt);
			life.status(Status.FINISHED, agent, resolvedAt);
			life.save();
		}

		private void reopened(Story story) {
			User agent = person("omar.agent");
			User customer = person(DemoAccounts.CUSTOMER);
			LocalDateTime createdAt = now.minusDays(6);
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(agent, customer, createdAt);
			life.comment(agent, DemoStories.AGENT_REPLIES.get(4), CommentVisibility.PUBLIC, createdAt.plusMinutes(40));
			life.status(Status.EXECUTED, agent, createdAt.plusMinutes(40));
			life.comment(agent, DemoStories.CLOSING_REPLIES.get(0), CommentVisibility.PUBLIC, createdAt.plusHours(5));
			life.status(Status.FINISHED, agent, createdAt.plusHours(5));
			LocalDateTime reopenedAt = createdAt.plusDays(1);
			life.reopen(customer, "One colleague still does not receive the reset email.", reopenedAt);
			life.comment(agent, "Sorry about that. Looking at your colleague's account now.",
					CommentVisibility.PUBLIC, reopenedAt.plusHours(1));
			life.status(Status.EXECUTED, agent, reopenedAt.plusHours(1));
			life.save();
		}

		private void waitingForReply(Story story) {
			User customer = person(DemoAccounts.CUSTOMER);
			LocalDateTime createdAt = now.minusHours(3);
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(person("lina.agent"), customer, createdAt);
			life.save();
		}

		private void conversation(Story story) {
			User agent = person(DemoAccounts.AGENT);
			User customer = person(DemoAccounts.CUSTOMER);
			LocalDateTime createdAt = now.minusHours(5);
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(agent, customer, createdAt);
			life.comment(agent, DemoStories.AGENT_REPLIES.get(1), CommentVisibility.PUBLIC, createdAt.plusMinutes(40));
			life.status(Status.EXECUTED, agent, createdAt.plusMinutes(40));
			life.comment(customer, DemoStories.CUSTOMER_REPLIES.get(1), CommentVisibility.PUBLIC, createdAt.plusMinutes(90));
			life.comment(agent, DemoStories.INTERNAL_NOTES.get(3), CommentVisibility.INTERNAL, createdAt.plusMinutes(120));
			life.comment(agent, DemoStories.AGENT_REPLIES.get(3), CommentVisibility.PUBLIC, createdAt.plusMinutes(130));
			life.save();
		}

		private void archived(Story story) {
			User agent = person("lina.agent");
			User customer = person("emma.client");
			LocalDateTime createdAt = now.minusDays(25);
			Lifecycle life = new Lifecycle(story, customer, createdAt);
			life.assign(agent, customer, createdAt);
			life.comment(agent, DemoStories.AGENT_REPLIES.get(3), CommentVisibility.PUBLIC, createdAt.plusHours(2));
			life.status(Status.EXECUTED, agent, createdAt.plusHours(2));
			life.comment(agent, DemoStories.CLOSING_REPLIES.get(1), CommentVisibility.PUBLIC, createdAt.plusDays(1));
			life.status(Status.FINISHED, agent, createdAt.plusDays(1));
			life.rate(customer, 5, DemoStories.HAPPY_FEEDBACK.get(0), createdAt.plusDays(1).plusHours(2));
			life.archive();
			life.save();
		}

		private User person(String username) {
			return people.get(username);
		}

		private User otherCustomer() {
			List<String> others = DemoAccounts.CUSTOMERS.subList(1, DemoAccounts.CUSTOMERS.size());
			return person(pick(others));
		}

		private User weightedAgent() {
			double roll = random.nextDouble();
			if (roll < 0.4) {
				return person(DemoAccounts.AGENTS.get(0));
			}
			return person(DemoAccounts.AGENTS.get(roll < 0.7 ? 1 : 2));
		}

		private int rating(boolean slaMissed) {
			double roll = random.nextDouble();
			int rating = roll < 0.5 ? 5 : roll < 0.8 ? 4 : roll < 0.92 ? 3 : roll < 0.97 ? 2 : 1;
			return slaMissed ? Math.max(1, rating - 1) : rating;
		}

		private String feedbackText(int rating) {
			if (rating >= 4) {
				return random.nextDouble() < 0.6 ? pick(DemoStories.HAPPY_FEEDBACK) : null;
			}
			return rating <= 2 ? pick(DemoStories.UNHAPPY_FEEDBACK) : null;
		}

		private <T> T pick(List<T> options) {
			return options.get(random.nextInt(options.size()));
		}

		private double between(double low, double high) {
			return low + random.nextDouble() * (high - low);
		}

		private long minutes(long low, long high) {
			return low + (long) (random.nextDouble() * (high - low));
		}

		private long scaled(long target, double factor) {
			return Math.round(target * factor);
		}

		/** Mirrors what the real services record, but with the timestamps of the story. */
		private final class Lifecycle {

			private final Ticket ticket;
			private final List<Comment> comments = new ArrayList<>();
			private final List<TicketEvent> events = new ArrayList<>();
			private TicketFeedback feedback;

			Lifecycle(Story story, User customer, LocalDateTime createdAt) {
				Priority priority = story.priority();
				ticket = Ticket.builder()
						.title(story.title())
						.description(story.description())
						.priority(priority.name())
						.project(projects.get(story.project()))
						.createdBy(customer)
						.status(Status.OPEN)
						.createdAt(createdAt)
						.updatedAt(createdAt)
						.firstResponseDueAt(createdAt.plusMinutes(SlaDefaults.firstResponseMinutes(priority)))
						.resolutionDueAt(createdAt.plusMinutes(SlaDefaults.resolutionMinutes(priority)))
						.build();
				event(TicketEventType.CREATED, customer, null, Status.OPEN.name(), null, createdAt);
			}

			void assign(User agent, User by, LocalDateTime at) {
				ticket.setAssignedTo(agent);
				event(TicketEventType.ASSIGNED, by, null, agent.getUsername(), null, at);
			}

			void comment(User author, String content, CommentVisibility visibility, LocalDateTime at) {
				comments.add(Comment.builder()
						.ticket(ticket)
						.author(author)
						.content(content)
						.visibility(visibility)
						.createdAt(at)
						.build());
				boolean staff = author.getRole() == Role.AGENT || author.getRole() == Role.ADMIN;
				if (staff && visibility == CommentVisibility.PUBLIC && ticket.getFirstRespondedAt() == null) {
					ticket.setFirstRespondedAt(at);
				}
				event(TicketEventType.COMMENT_ADDED, author, null, null,
						"{\"visibility\":\"" + visibility.name() + "\"}", at);
				touch(at);
			}

			void status(Status next, User by, LocalDateTime at) {
				Status previous = ticket.getStatus();
				ticket.setStatus(next);
				ticket.setResolvedAt(next == Status.FINISHED ? at : null);
				event(TicketEventType.STATUS_CHANGED, by, previous.name(), next.name(), null, at);
				touch(at);
			}

			void reopen(User by, String reason, LocalDateTime at) {
				ticket.setStatus(Status.OPEN);
				ticket.setResolvedAt(null);
				ticket.setReopenedCount(ticket.getReopenedCount() + 1);
				event(TicketEventType.REOPENED, by, Status.FINISHED.name(), Status.OPEN.name(), reason, at);
				touch(at);
			}

			void rate(User by, int rating, String text, LocalDateTime at) {
				feedback = TicketFeedback.builder()
						.ticket(ticket)
						.rating(rating)
						.comment(text)
						.createdBy(by)
						.createdAt(at)
						.build();
				event(TicketEventType.FEEDBACK_ADDED, by, null, String.valueOf(rating),
						"{\"rating\":" + rating + "}", at);
			}

			void archive() {
				ticket.setArchived(true);
			}

			void save() {
				ticketRepository.save(ticket);
				commentRepository.saveAll(comments);
				ticketEventRepository.saveAll(events);
				if (feedback != null) {
					ticketFeedbackRepository.save(feedback);
				}
			}

			private void event(TicketEventType type, User actor, String from, String to, String metadata,
					LocalDateTime at) {
				events.add(TicketEvent.builder()
						.ticket(ticket)
						.eventType(type)
						.actor(actor)
						.fromValue(from)
						.toValue(to)
						.metadata(metadata)
						.createdAt(at)
						.build());
			}

			private void touch(LocalDateTime at) {
				if (at.isAfter(ticket.getUpdatedAt())) {
					ticket.setUpdatedAt(at);
				}
			}
		}
	}
}
