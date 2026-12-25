package com.support_tickets.demo.livedemo;

import static com.support_tickets.demo.entity.Priority.HIGH;
import static com.support_tickets.demo.entity.Priority.LOW;
import static com.support_tickets.demo.entity.Priority.MEDIUM;
import static com.support_tickets.demo.entity.Priority.URGENT;

import java.util.List;

import com.support_tickets.demo.entity.Priority;

/**
 * Content of the live demo: a fictional software company's support desk. Most stories get a
 * random but reproducible lifecycle; a few are scripted so that each demo role lands on
 * something worth showing (an SLA at risk, a breach, a ticket waiting for a rating...).
 */
final class DemoStories {

	static final String WEB = "Web App";
	static final String MOBILE = "Mobile App";
	static final String BILLING = "Billing";
	static final List<String> PROJECTS = List.of(WEB, MOBILE, BILLING);

	enum Plot {
		/** Lifecycle drawn from the random model. */
		RANDOM,
		/** demo.agent, in progress, 80% of the resolution window used. */
		AT_RISK,
		/** demo.agent, in progress, resolution target already missed. */
		BREACHED_OPEN,
		/** Just arrived, nobody assigned yet. */
		UNASSIGNED,
		/** demo.customer, resolved yesterday, not rated yet: the visitor can rate it. */
		AWAITING_RATING,
		/** demo.customer, resolved, reopened by the customer, picked up again. */
		REOPENED,
		/** demo.customer, opened a few hours ago, waiting for a first answer. */
		WAITING_FOR_REPLY,
		/** demo.customer and demo.agent mid-conversation. */
		CONVERSATION,
		/** Old, resolved and archived. */
		ARCHIVED
	}

	record Story(String title, String description, Priority priority, String project, Plot plot) {
	}

	static final List<Story> STORIES = List.of(
			new Story("Dashboard charts not loading after login",
					"Since this morning the dashboard shows empty chart frames. The rest of the page loads. Chrome on Windows.",
					HIGH, WEB, Plot.RANDOM),
			new Story("Export to CSV cuts off at 1,000 rows",
					"Our monthly export used to contain every ticket. Now it stops at exactly 1,000 rows.",
					MEDIUM, WEB, Plot.WAITING_FOR_REPLY),
			new Story("Password reset email never arrives",
					"Two people on my team requested a reset three times. Nothing in inbox or spam.",
					HIGH, WEB, Plot.REOPENED),
			new Story("Can't upload attachments larger than 5 MB",
					"Uploading a 7 MB PDF fails with 'Request too large'. The docs say the limit is 20 MB.",
					MEDIUM, WEB, Plot.RANDOM),
			new Story("Dark mode text unreadable on the settings page",
					"Grey text on a dark grey background in Settings > Notifications. Screenshot attached.",
					LOW, WEB, Plot.RANDOM),
			new Story("Search returns nothing for names with accents",
					"Searching 'Hélène' finds nothing, searching 'Helene' finds her. Both should work.",
					MEDIUM, WEB, Plot.RANDOM),
			new Story("Session expires every few minutes",
					"We are logged out roughly every 5 minutes since Tuesday, even while actively typing.",
					HIGH, WEB, Plot.RANDOM),
			new Story("Request: keyboard shortcut to close a ticket",
					"Power users would love a shortcut to resolve the open ticket without the mouse.",
					LOW, WEB, Plot.RANDOM),
			new Story("500 error when saving notification preferences",
					"Clicking Save on notification preferences shows 'Something went wrong'. Every browser.",
					HIGH, WEB, Plot.AT_RISK),
			new Story("Team invite link says 'expired' immediately",
					"New invite links show 'This invitation has expired' the moment they are opened. We are onboarding 30 people today.",
					URGENT, WEB, Plot.RANDOM),
			new Story("Date picker shows US format for EU users",
					"Our account is set to Europe/Paris but dates appear as MM/DD/YYYY.",
					LOW, WEB, Plot.RANDOM),
			new Story("Project list is slow with 200+ projects",
					"The project picker takes 8-10 seconds to open on our account.",
					MEDIUM, WEB, Plot.RANDOM),
			new Story("SSO login loops back to the sign-in page",
					"After authenticating with our identity provider we land on the sign-in page again. Nobody can log in.",
					URGENT, WEB, Plot.RANDOM),
			new Story("Typo in the onboarding checklist",
					"Step 3 says 'Invite you team'.",
					LOW, WEB, Plot.ARCHIVED),
			new Story("iOS app crashes when opening a notification",
					"Tapping any push notification closes the app instantly. iPhone 15, latest app version.",
					URGENT, MOBILE, Plot.RANDOM),
			new Story("Android: push notifications arrive twice",
					"Every notification shows up two times, a few seconds apart.",
					MEDIUM, MOBILE, Plot.RANDOM),
			new Story("Offline mode loses drafts",
					"I wrote a long reply on the train, offline. When the connection came back the draft was gone.",
					HIGH, MOBILE, Plot.CONVERSATION),
			new Story("Biometric login option missing on some phones",
					"Face unlock works for half the team; the other half never see the option.",
					MEDIUM, MOBILE, Plot.RANDOM),
			new Story("App stuck on splash screen after update",
					"After today's update the app never gets past the logo. Reinstalling did not help.",
					URGENT, MOBILE, Plot.RANDOM),
			new Story("Photos attached from the gallery are rotated",
					"Portrait photos are attached sideways.",
					LOW, MOBILE, Plot.RANDOM),
			new Story("Tablet layout cuts off the sidebar",
					"On a 10-inch tablet in landscape, the sidebar is half hidden.",
					LOW, MOBILE, Plot.RANDOM),
			new Story("Location permission requested on every launch",
					"The app asks for location every single time, even after 'Allow'.",
					MEDIUM, MOBILE, Plot.RANDOM),
			new Story("Sync takes over a minute on mobile data",
					"On Wi-Fi sync is instant; on 4G it takes 60-90 seconds.",
					MEDIUM, MOBILE, Plot.RANDOM),
			new Story("Can't sign out on Android",
					"The Sign out button does nothing. Clearing app data is the only way out.",
					HIGH, MOBILE, Plot.RANDOM),
			new Story("Charged twice for the December invoice",
					"Our card shows two identical charges for the December invoice. Please refund one.",
					URGENT, BILLING, Plot.BREACHED_OPEN),
			new Story("VAT number missing from invoices",
					"We added our VAT number in billing settings but it does not appear on the PDF invoice.",
					MEDIUM, BILLING, Plot.RANDOM),
			new Story("Upgrade to the Business plan fails with a card error",
					"The upgrade page says 'card declined' but our bank sees no attempt.",
					HIGH, BILLING, Plot.RANDOM),
			new Story("Send invoices to a different email",
					"Please send invoices to our accounting address instead of mine.",
					LOW, BILLING, Plot.AWAITING_RATING),
			new Story("Downgrade didn't reduce the seat count",
					"We moved from 25 to 10 seats last month but were billed for 25 again.",
					MEDIUM, BILLING, Plot.RANDOM),
			new Story("Refund request for unused seats",
					"We removed 5 seats in the middle of the cycle. Can we get a prorated refund?",
					MEDIUM, BILLING, Plot.RANDOM),
			new Story("Payment page doesn't accept AMEX",
					"Our company card is AMEX and the payment form rejects it as invalid.",
					HIGH, BILLING, Plot.RANDOM),
			new Story("Annual renewal date is wrong",
					"Settings show a renewal on March 3rd; our contract says February 1st.",
					LOW, BILLING, Plot.RANDOM),
			new Story("Receipt PDF fails to download",
					"Clicking Download receipt opens a blank tab.",
					MEDIUM, BILLING, Plot.RANDOM),
			new Story("Trial ended earlier than announced",
					"The trial page promised 14 days; we were locked out after 10.",
					HIGH, BILLING, Plot.RANDOM),
			new Story("API rate limit hit at 10 requests per minute",
					"Our plan includes 600 requests/minute but we receive 429 after about 10.",
					HIGH, WEB, Plot.RANDOM),
			new Story("Webhook deliveries failing with 401",
					"All webhook deliveries to our endpoint fail with 401 since the secret rotation.",
					HIGH, WEB, Plot.RANDOM),
			new Story("Audit log missing role changes",
					"When an admin changes someone's role nothing appears in the audit log.",
					MEDIUM, WEB, Plot.RANDOM),
			new Story("Scheduled report emails arrive empty",
					"The weekly report email arrives on time, but the table inside is empty.",
					MEDIUM, WEB, Plot.UNASSIGNED),
			new Story("Custom domain shows a certificate warning",
					"Visitors to our help-center domain see a browser security warning since this morning.",
					URGENT, WEB, Plot.UNASSIGNED),
			new Story("Bulk-assign tickets times out",
					"Selecting more than 50 tickets and assigning them ends with a timeout.",
					MEDIUM, WEB, Plot.RANDOM));

	static final List<String> AGENT_REPLIES = List.of(
			"Thanks for the report. I can reproduce it and I'm on it.",
			"Thanks for flagging this. Could you tell me roughly when it started?",
			"I've passed this to the engineering team with your details. I'll update you here.",
			"Thanks! A fix for this is being tested now; I'll confirm once it is live.",
			"Sorry about the trouble. I've checked your account and found the cause.",
			"Got it. Could you try once more in a private window and tell me what you see?");

	static final List<String> CUSTOMER_REPLIES = List.of(
			"Thanks for the quick answer!",
			"It started on Monday, after the update.",
			"Tried again in a private window, same result.",
			"Thanks, we'll wait for the fix.",
			"Here is a screenshot of what we see.",
			"It is happening for the whole team, not just me.");

	static final List<String> INTERNAL_NOTES = List.of(
			"Looks related to the last release. Checking the logs before replying.",
			"Customer is on the Business plan; prioritise.",
			"Same root cause as the ticket from last week. Linking them.",
			"Engineering confirmed the bug, fix scheduled for the next deploy.",
			"Asked billing to double-check the payment provider logs.");

	static final List<String> CLOSING_REPLIES = List.of(
			"The fix is live. I'm closing this ticket; reply here if anything still looks off.",
			"All sorted on our side. Thanks for your patience!",
			"Done. I've also added a note to make sure it doesn't happen again.",
			"Resolved. Let us know if you need anything else.");

	static final List<String> HAPPY_FEEDBACK = List.of(
			"Fast and clear, thank you!", "Great support as always.", "Solved in no time.");
	static final List<String> UNHAPPY_FEEDBACK = List.of(
			"Took longer than I hoped.", "Fixed in the end, but we waited a lot.");

	private DemoStories() {
	}
}
