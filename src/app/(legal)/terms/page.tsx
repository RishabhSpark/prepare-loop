import { H2, LegalPage, P, UL } from "@/components/legal";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/legal";

export const metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service">
      <P>Last updated {LEGAL_UPDATED}.</P>
      <P>
        By signing in to or using Prepare Loop you agree to these terms. If you don&apos;t agree,
        please don&apos;t use it.
      </P>

      <H2>The service</H2>
      <P>
        Prepare Loop helps you organise interview preparation and a job search. It&apos;s offered
        free of charge, as a side project, and it can change, pause or stop at any time. It&apos;s
        not career, legal or financial advice, and it doesn&apos;t guarantee any outcome.
      </P>

      <H2>Your account</H2>
      <UL>
        <li>You must be at least 16 and able to form a binding agreement.</li>
        <li>
          You sign in through Google or GitHub and are responsible for what happens under your
          account and for keeping your CLI tokens secret.
        </li>
        <li>One person per account. Don&apos;t share your account or tokens.</li>
      </UL>

      <H2>Your content</H2>
      <P>
        What you enter is yours. You give us only the permission needed to store it and show it back
        to you, and to show lists you choose to publish to other signed-in users. You promise you
        have the right to store what you add, including other people&apos;s contact details. You can
        export or delete it at any time.
      </P>

      <H2>Acceptable use</H2>
      <P>Please don&apos;t:</P>
      <UL>
        <li>break the law or infringe anyone&apos;s rights;</li>
        <li>
          try to access other people&apos;s data, probe or disrupt the service, or get around its
          limits;
        </li>
        <li>
          use automation beyond the supported CLI and API, or at a rate that degrades the service
          for others;
        </li>
        <li>publish lists that are unlawful, abusive or misleading.</li>
      </UL>
      <P>We may remove content or suspend accounts that break these rules.</P>

      <H2>Third-party services</H2>
      <P>
        Sign-in is provided by Google and GitHub, and problem links point to third-party sites such
        as LeetCode. Prepare Loop isn&apos;t affiliated with or endorsed by them, and their own
        terms apply to their services.
      </P>

      <H2>No warranty</H2>
      <P>
        The service is provided &quot;as is&quot; and &quot;as available&quot;, without warranties
        of any kind. We don&apos;t promise it will be uninterrupted or error-free, or that data
        won&apos;t be lost. Export a backup regularly.
      </P>

      <H2>Limit of liability</H2>
      <P>
        To the extent the law allows, we aren&apos;t liable for indirect or consequential losses, or
        for lost data, opportunities or income, arising from your use of the service. Our total
        liability for any claim is limited to the greater of what you paid us (nothing) and 50 USD.
        Nothing in these terms limits liability that can&apos;t be limited by law.
      </P>

      <H2>Ending things</H2>
      <P>
        You can stop using Prepare Loop and delete your account at any time (Settings → Delete
        account). We may suspend or end access if you break these terms or if we shut the service
        down.
      </P>

      <H2>Changes</H2>
      <P>
        We may update these terms. If a change is material we&apos;ll update the date above, and
        continuing to use the service afterwards means you accept the new terms.
      </P>

      <H2>Contact</H2>
      <P>
        Questions:{" "}
        <a className="underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        . See also our{" "}
        <a className="underline underline-offset-4" href="/privacy">
          privacy policy
        </a>
        .
      </P>
    </LegalPage>
  );
}
