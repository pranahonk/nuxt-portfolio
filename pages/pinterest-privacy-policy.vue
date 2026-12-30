<template>
  <main class="ds-policy-doc ds-reveal">
    <div class="mb-6">
      <NuxtLink to="/" class="ds-btn-ghost px-0 hover:px-2.5">
        ← Back home
      </NuxtLink>
    </div>
    <article class="ds-card p-6 sm:p-10 text-ink-secondary">
      <h1>
        Privacy Policy — pwijaya Visual UI Publisher
      </h1>
      <p class="mb-8 italic">Last updated: October 25, 2026</p>
      <p class="mb-8 rounded-lg border-l-4 border-blue-500 bg-blue-50 p-4 dark:bg-blue-900/20">
        This owner-operated tool prepares original mobile interface concepts for Pinterest,
        sends drafts to Discord for review, and supports controlled publication. It is not
        a public service for connecting other people's accounts. Live publication remains
        subject to account access, review and deployment checks.
      </p>

      <section>
        <h2>Operator and contact</h2>
        <p>
          Prana Apsara Wijaya operates this tool under the pwijaya name. For privacy,
          access, correction or removal requests, email
          <a href="mailto:helpmeprana@gmail.com">helpmeprana@gmail.com</a>
          with the subject “Visual UI Publisher privacy request”. Please identify the
          relevant account or content, but do not send passwords, authorization codes or tokens.
          Ownership may need to be verified before account information is disclosed or changed.
        </p>
      </section>

      <section>
        <h2>Information processed</h2>
        <p>
          The tool processes the connected Pinterest account's identity, selected board
          identifiers and ownership/visibility information, original Pin copy and images,
          source research, asset-license and review records, publication timestamps and
          returned Pin identifiers. It uses credentials to authorize Pinterest API requests.
        </p>
        <p>
          Discord information includes the configured owner's user identifier, review
          channel and message identifiers, and Edit, Reject and Pause actions. PostgreSQL
          stores immutable draft versions, image bytes and hashes, Markdown evidence and
          publication/review state. Operational logs may contain sanitized status and errors.
          The publisher does not read private messages or manage advertisements.
        </p>
      </section>

      <section>
        <h2>Purpose and service providers</h2>
        <p>
          Information is used to prepare and review original content, verify the intended
          account and board, prevent duplicate publication, record owner interventions and
          reconcile uncertain API outcomes without blindly publishing again.
        </p>
        <p>
          Pinterest receives authorized API requests and content selected for publication.
          Discord receives draft images, copy, source metadata and review controls, visible
          to people with access to the configured channel. The operator's execution and
          database hosts retain the operational records described here. Processing may
          occur in countries where these services and hosts operate.
        </p>
        <p>
          The publishing helper does not generate content itself. If AI or design services
          are used during creative preparation, material submitted to them is subject to
          their terms and privacy practices. Credentials and unrelated personal information
          must not be included in that material. Opening the service to other users or
          materially changing its data processing requires this policy to be reviewed.
        </p>
        <p>
          The tool is not designed to sell personal information or disclose it for targeted
          advertising. Public Pins may be viewed, copied or retained by Pinterest and others.
        </p>
      </section>

      <section>
        <h2>Retention, revocation and removal</h2>
        <p>
          Draft versions and publication ledgers are retained for review history, duplicate
          prevention and reconciliation. The current implementation does not automatically
          expire these records. Immutable database versions require deliberate administrative
          handling for removal; deletion is not immediate or automatic.
        </p>
        <p>
          Revoking Pinterest authorization stops future authorized access but does not by
          itself delete stored drafts, Discord attachments or existing Pinterest content.
          Send removal requests to the contact above. The operator will assess the affected
          records and coordinate action across the relevant services, retaining only what
          remains necessary for legitimate security, reconciliation or legal purposes.
          Copies held independently by third parties may remain outside the operator's control.
        </p>
      </section>

      <section>
        <h2>Security and changes</h2>
        <p>
          The workflow is designed to keep credentials out of tracked source and public
          messages, restrict review controls to the configured owner, verify account and
          board identity, and record intent before publication. Deployment and access controls
          must be checked before activation. No system can guarantee absolute security.
        </p>
        <p>
          Updates to this policy will be published on this page with a revised date.
          This policy covers Visual UI Publisher only, not the separate Bible applications
          or the independent privacy practices of Pinterest and Discord.
        </p>
      </section>
    </article>
  </main>
</template>

<script setup lang="ts">
useHead({
  title: 'Privacy Policy — pwijaya Visual UI Publisher',
  meta: [{ name: 'description', content: 'Privacy, retention and removal information for the owner-operated pwijaya Visual UI Publisher.' }],
  link: [{ rel: 'canonical', href: 'https://www.pwijaya.com/pinterest-privacy-policy' }]
})
</script>

<style scoped>
section { @apply mb-8 space-y-4; }
h2 { @apply text-2xl font-semibold text-gray-900 dark:text-white; }
a { @apply text-blue-700 underline dark:text-blue-300; }
</style>
