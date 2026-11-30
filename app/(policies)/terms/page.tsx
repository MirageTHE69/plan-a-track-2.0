import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of service | Plan A Track" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of service</h1>
      <p className="text-sm text-text-muted">Effective 24 November 2026</p>
      <p>These terms cover use of Plan A Track at plannertech.in. By using the service for a catering business, you confirm that the business has authorized you to act for it.</p>
      <h2>Accounts and team access</h2>
      <p>Use the account assigned to you, protect your sign-in details and report suspected unauthorized access. Workspace administrators are responsible for assigning appropriate roles and removing access when a team member leaves.</p>
      <h2>Client records and documents</h2>
      <p>Only enter information you have permission to use. You retain your rights in the content you provide and authorize Plan A Track to store, process and display it to deliver the service. Check quantities, prices, taxes, guest counts and client details before sending a quotation or invoice or confirming a booking.</p>
      <h2>Bookings and payments</h2>
      <p>The catering business and its client agree on the menu, price, delivery, cancellation and refund arrangements for each event. The business handles those commitments and any disputes about its catering work. When you use an external payment processor, its terms also apply to the payment.</p>
      <h2>Acceptable use and email</h2>
      <p>Use Plan A Track for authorized catering operations. Do not access another business’s records without permission, interfere with the service, or use it to send unsolicited messages. Only connect a Google sender account you are authorized to manage. The <Link href="/privacy">privacy policy</Link> explains the permissions used for recovery email and how to disconnect the account.</p>
      <h2>Account and service questions</h2>
      <p>Contact your workspace administrator for changes to team access or business records. For platform support, a security concern or questions about these terms, email <a href="mailto:admin.bookacaterer@gmail.com">admin.bookacaterer@gmail.com</a>.</p>
    </>
  );
}
