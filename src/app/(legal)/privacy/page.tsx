import { H2, LegalPage, P, UL } from "@/components/legal";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/legal";

export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <P>Last updated {LEGAL_UPDATED}.</P>
      <P>
        Prepare Loop is a personal tool for tracking interview preparation and a job search. This
        page explains what it stores about you, why, who can see it, and how to remove it. We
        don&apos;t sell your data, show ads, or use it to train models.
      </P>

      <H2>What we collect</H2>
      <UL>
        <li>
          <strong>Sign-in details.</strong> When you continue with Google or GitHub we receive your
          name, email address, profile picture and the provider&apos;s id for you. We use the
          provider only to confirm who you are: we don&apos;t keep its access or refresh tokens, and
          we never see your password.
        </li>
        <li>
          <strong>What you enter.</strong> Problems, attempts and notes, system design concepts,
          companies, applications, contacts, interviews, stories, mock interviews, offers (including
          salary figures), plans, reviews and your settings, such as time zone and target date.
          Contacts you add are other people&apos;s details, so only add what you&apos;re entitled to
          keep.
        </li>
        <li>
          <strong>Feedback you send.</strong> Bug reports and feature requests you submit, with the
          app version and page they were sent from, and our reply. We read them to improve the app.
          They are deleted with your account.
        </li>
        <li>
          <strong>CLI tokens.</strong> If you create access tokens for the command-line tool, we
          store a one-way hash and a short prefix, never the token itself.
        </li>
        <li>
          <strong>Technical data.</strong> Our hosting provider processes requests and may keep logs
          (such as IP address, browser and time) for security and reliability. We don&apos;t run
          analytics or advertising trackers.
        </li>
      </UL>

      <H2>Cookies and local storage</H2>
      <P>
        We use a session cookie to keep you signed in, security cookies used by the sign-in system,
        and your browser&apos;s local storage to remember your light or dark theme. We don&apos;t
        use tracking cookies.
      </P>

      <H2>How we use it</H2>
      <P>
        To run the service for you: build your daily plan, schedule revisions, show your progress,
        and let you export or delete your data. We don&apos;t use it for anything else.
      </P>

      <H2>Who can see it</H2>
      <UL>
        <li>
          <strong>Only you</strong> see your data, with one exception you control: if you set a
          problem list to public, its title, description, questions and your display name are
          visible to other signed-in users. Private lists and everything else stay private.
        </li>
        <li>
          <strong>Our service providers</strong> process data on our behalf to host the app and
          store the database: currently Vercel (hosting) and Neon (database), plus Google or GitHub
          for sign-in. They may only use it to provide those services.
        </li>
        <li>
          <strong>Legal requests.</strong> We may disclose data if the law requires it.
        </li>
      </UL>

      <H2>Your choices</H2>
      <UL>
        <li>
          <strong>Export</strong> everything as a JSON file from Settings → Backup.
        </li>
        <li>
          <strong>Correct</strong> anything by editing it in the app.
        </li>
        <li>
          <strong>Delete</strong> your account and all your data from Settings → Delete account. It
          takes effect immediately; copies in the database provider&apos;s backups disappear when
          those backups expire on their normal schedule. Your public lists are deleted with it.
        </li>
        <li>
          <strong>Revoke</strong> CLI tokens from Settings → CLI access at any time.
        </li>
      </UL>
      <P>
        If you&apos;re in the EU, UK or a similar region you also have the right to access, rectify,
        erase, restrict and port your data, and to complain to your data protection authority. Most
        of this you can do yourself above; for anything else, email us.
      </P>

      <H2>Keeping it safe</H2>
      <P>
        Connections use HTTPS, sessions are stored server-side, every request is limited to the
        signed-in person&apos;s own records, and access tokens are stored hashed. No system is
        perfectly secure, so please use a strong account on your sign-in provider.
      </P>

      <H2>Where it&apos;s stored and for how long</H2>
      <P>
        Data lives in our hosting and database providers&apos; data centres, which may be outside
        your country. We keep it until you delete your account.
      </P>

      <H2>Children</H2>
      <P>
        Prepare Loop isn&apos;t for people under 16, and we don&apos;t knowingly collect their data.
      </P>

      <H2>Changes</H2>
      <P>
        If we change this policy in a meaningful way we&apos;ll update the date above and, where
        practical, tell you in the app.
      </P>

      <H2>Contact</H2>
      <P>
        Questions or requests:{" "}
        <a className="underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </P>
    </LegalPage>
  );
}
