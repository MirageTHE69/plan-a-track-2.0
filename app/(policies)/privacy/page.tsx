import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy | Plan A Track" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="text-sm text-text-muted">Effective 24 November 2026</p>
      <p>Plan A Track helps catering teams manage enquiries, quotations, bookings and event operations. This policy explains what information the service uses and whom to contact about it.</p>
      <h2>Account and catering records</h2>
      <p>We use account identifiers, password hashes and team roles to sign users in and control access. A caterer may enter client names, phone numbers, event addresses, menus, staffing details, invoices and payment records. We process these records to provide the features the caterer uses. The caterer manages its team’s access and chooses which documents to share.</p>
      <h2>Google account access and recovery email</h2>
      <p>Only a platform administrator connects the designated Gmail sender. Google provides its email address and verification status so we can confirm the correct account. The administrator grants permission to send email. This permission does not give Plan A Track access to read the mailbox or its contacts.</p>
      <p>We use the Gmail API to send a connection test and requested password recovery messages. Google receives the recipient address, subject and message body. A recovery message contains a reset link that expires after 15 minutes. A catering team member can request a reset without connecting a personal Google account.</p>
      <p>We store the sender address and encrypted credentials, including the refresh token, in the application database so the service can send mail when the administrator is offline. Choosing <strong>Disconnect Gmail</strong> in the admin panel removes the saved sender and credentials from the active database. The Google account owner can also revoke access in their Google Account. Revoking access does not delete messages already delivered.</p>
      <p>Our use and transfer of information received from Google APIs follows the Google API Services User Data Policy, including its Limited Use requirements. <a href="https://developers.google.com/terms/api-services-user-data-policy">Read Google’s policy</a>.</p>
      <h2>Hosting, payments and browser storage</h2>
      <p>DigitalOcean hosts the production application and its database. If a caterer creates a Razorpay payment link, we send Razorpay the amount, order reference and available client contact details to create that link and match the payment to the order. The app also uses browser storage for sign-in and preferences such as the display theme.</p>
      <h2>Access, correction and deletion</h2>
      <p>If a caterer entered your details, contact that business about its event or billing records. For a Plan A Track account, a Google connection or a privacy request, email <a href="mailto:admin.bookacaterer@gmail.com">admin.bookacaterer@gmail.com</a>. Identify the account or catering business and the record you want reviewed. Please leave out passwords, reset links and Google authorization codes.</p>
    </>
  );
}
