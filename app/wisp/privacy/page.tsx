import type { Metadata } from 'next';

import LegalDocument from '@/components/LegalDocument';
import { buildPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = buildPageMetadata({
  title: 'Wisp Privacy Policy | Sixsmith Games',
  description: 'How Wisp saves your game on Android, what you can share with support, and how to delete your data.',
  path: '/wisp/privacy',
});

const sections = [
  {
    title: 'What Wisp saves on your device',
    paragraphs: [
      'Wisp stores your character name and choices, settlement, party, resources, adventure progress, and settings in the game’s private storage. This lets you continue where you left off. Wisp keeps a local backup and may keep a damaged save for recovery.',
      'Your campaign stays on your device unless you choose to share a copy. This version runs without ads, in-game purchases, or a Sixsmith Games account. Wisp does not send gameplay analytics to Sixsmith Games or sell your personal information.',
    ],
  },
  {
    title: 'How to delete a save',
    paragraphs: [
      'Starting a new game replaces your current campaign. To remove all local Wisp data, including settings, backups, and recovery files, open Android Settings, select Apps, then Wisp, then Storage, and choose Clear data or Clear storage. Uninstalling Wisp also removes its private app data.',
      'Clearing storage or uninstalling the game erases your progress. Sixsmith Games has no cloud copy to restore. Delete any files you exported separately from the folder or service you chose.',
    ],
  },
  {
    title: 'If you ask for help',
    paragraphs: [
      'If a save is damaged, you can copy support details to your clipboard or export a recovery file where supported. The file can include your character name, damaged campaign data, game version, operating system, save status, and an incident reference. You decide where to save it and whether to send it to us.',
      'When you contact us, we use your email address, message, and any files you send to investigate the issue and reply. Please leave out passwords, payment details, and verification codes.',
      'We use access controls to protect support correspondence. Our email and hosting providers process information to deliver these services. We keep support records only as long as reasonably needed to handle your request, resolve related disputes, and meet legal obligations. We may disclose information when required by law.',
    ],
  },
  {
    title: 'Google Play and website visits',
    paragraphs: [
      'Google Play and Android may collect installation, crash, and performance information under your Google and device settings. Google may provide Sixsmith Games with reports to help us diagnose problems and improve stability.',
      'Opening this policy in a browser sends a web request to our website. Our hosting and analytics providers may process information such as your IP address, browser, and page visits. The Privacy link at the bottom of this page explains our website practices and choices.',
    ],
  },
  {
    title: 'Children’s privacy',
    paragraphs: [
      'Sixsmith Games does not knowingly collect personal information from children under 13 without legally valid consent. If you believe a child has sent us personal information, please contact us so we can review and delete it as appropriate.',
    ],
  },
  {
    title: 'Questions and data requests',
    paragraphs: [
      'Email info@sixsmithgames.com with “Wisp privacy” in the subject line to ask a question or request access, correction, or deletion of information we hold. We may need to verify your request and retain records required by law.',
      'When our practices change, we will update this page and its effective date.',
    ],
  },
] satisfies Parameters<typeof LegalDocument>[0]['sections'];

/** Make Wisp’s Android privacy notice available to players and reviewers without signing in. */
export default function WispPrivacyPage() {
  return (
    <LegalDocument
      eyebrow="Sixsmith Games"
      title="Wisp Privacy Policy"
      summary="This policy covers the free Android test version of Wisp by Sixsmith Games. You can play offline. Your game is saved on your device, and you choose what to share with us when you need help."
      effectiveDate="December 14, 2026"
      sections={sections}
    />
  );
}
