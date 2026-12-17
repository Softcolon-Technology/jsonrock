import type { Metadata } from 'next'
import LegalLayout from '@/components/legal-layout'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Learn how JsonRock collects, uses, and protects your personal data.',
  alternates: {
    canonical: 'https://jsonrock.com/privacy-policy',
  },
}

export default function PrivacyPolicy() {
  return (
    <LegalLayout title='Privacy Policy' lastUpdated='12/8/2026'>
      <section>
        <h2 className='text-xl font-bold mt-6'>1. Introduction</h2>
        <p>
          Welcome to JsonRock ("we," "our," or "us"). We respect your privacy
          and are committed to protecting your personal data. This privacy
          policy will inform you as to how we look after your personal data when
          you visit our website and tell you about your privacy rights and how
          the law protects you.
        </p>
        <br />

        <h2 className='text-xl font-bold mt-6'>2. Data We Collect</h2>
        <p>
          We may collect, use, store, and transfer different kinds of personal
          data about you which we have grouped together as follows:
        </p>
        <ul className='list-disc ml-6 space-y-2'>
          <li>
            <b>Identity Data</b> includes name, username or similar identifier.
          </li>
          <li>
            <b>Contact Data</b> includes email address.
          </li>
          <li>
            <b>Technical Data</b> includes internet protocol (IP) address, your
            login data, browser type and version, time zone setting and
            location, and other technology on the devices you use to access this
            website.
          </li>
          <li>
            <b>Usage Data</b> includes information about how you use our
            website, products, and services.
          </li>
          <li>
            <b>Content Data</b> includes the JSON or text data you provide while
            using our editor tools.
          </li>
        </ul>
        <br />

        <h2 className='text-xl font-bold mt-6'>3. Editor Data</h2>
        <ul className='list-disc ml-6 space-y-2'>
          <li>
            <b>Local drafts:</b> A new editor draft remains only in the open
            browser tab until it is edited. Signed-in drafts are saved online
            automatically after a meaningful edit. Edited signed-out drafts are
            stored in this browser&apos;s local storage and remain on this
            device until you choose to save them online. Clearing browser data
            removes those local copies.
          </li>
          <li>
            <b>Online saves and sharing:</b> When a document is saved or shared,
            the browser encrypts the document content and sends the ciphertext
            to our service. The service also receives document metadata needed
            to operate sharing and workspaces, such as document type, owner,
            access settings, project association, and timestamps. Public links
            may be read by anyone who has the link; private links also require
            the configured password.
          </li>
          <li>
            <b>Saved-file history on this device:</b> This browser may contain
            local drafts or previously cached copies of online documents.
            Clearing local history removes those device copies; it does not
            delete online documents.
          </li>
          <li>
            <b>Authentication and service providers:</b> Clerk provides sign-in
            and account services. Advertising and audience-measurement scripts
            are limited to selected marketing and legal pages and are not
            intentionally loaded on editor, saved-file, Diff, or Workspace
            routes. Analytics events are configured with a route path only, not
            editor content, encryption keys, query strings, or full share URLs.
          </li>
          <li>
            <b>Retention and deletion:</b> Online documents and account metadata
            remain until deleted under the product&apos;s available controls or
            operational policies. Exact backup and service-provider retention
            periods are deployment settings and require owner review; this
            policy does not promise a fixed period that the repository cannot
            verify.
          </li>
        </ul>
        <br />

        <h2 className='text-xl font-bold mt-6'>4. How We Use Your Data</h2>
        <p>
          We will only use your personal data when the law allows us to. Most
          commonly, we will use your personal data in the following
          circumstances:
        </p>
        <ul className='list-disc ml-6 space-y-2'>
          <li>
            Where we need to perform the contract we are about to enter into or
            have entered into with you.
          </li>
          <li>
            Where it is necessary for our legitimate interests and your
            interests and fundamental rights do not override those interests.
          </li>
          <li>Where we need to comply with a legal obligation.</li>
        </ul>
        <br />

        <h2 className='text-xl font-bold mt-6'>5. Data Security</h2>
        <p>
          We have put in place appropriate security measures to prevent your
          personal data from being accidentally lost, used, or accessed in an
          unauthorized way, altered, or disclosed.
        </p>
        <br />

        <h2 className='text-xl font-bold mt-6'>6. Contact Us</h2>
        <p>
          If you have any questions about this privacy policy or our privacy
          practices, please contact us at:{' '}
          <a href='mailto:support@softcolon.com' className='text-[#00B3B7]'>
            support@softcolon.com
          </a>
          .
        </p>
        <br />
      </section>
    </LegalLayout>
  )
}
