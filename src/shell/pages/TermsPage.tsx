import { useLocalization } from "../localization/localization";
import { AppTextPage, type TextPageContent } from "@sudobility/building_blocks";
import { useAppConfig } from "../config/app-config";

/**
 * Public "Terms" page, built on `@sudobility/building_blocks`' `AppTextPage` — see `PrivacyPage.tsx` for the
 * same "adapted, not copied" note (this app has no subscriptions/billing, so that section is dropped; it
 * adds an explicit "you own your screenplay content" clause instead, since that's a real, meaningful thing
 * to state for this app's domain). Reasonable placeholder legal content, not reviewed by counsel.
 */
export function TermsPage() {
  const { t, tArray } = useLocalization(); const { appName, supportEmail, appDomain } = useAppConfig();
  const items = (key: string) => tArray(key);

  const text: TextPageContent = {
    title: t("terms.title"),
    lastUpdated: t("terms.lastUpdated"),
    sections: [
      { title: t("terms.sections.acceptance.title"), content: t("terms.sections.acceptance.content", { appName: appName }) },
      { title: t("terms.sections.service.title"), content: t("terms.sections.service.content", { appName: appName }) },
      { title: t("terms.sections.accounts.title"), content: t("terms.sections.accounts.content") },
      { title: t("terms.sections.ownership.title"), content: t("terms.sections.ownership.content") },
      { title: t("terms.sections.usage.title"), description: t("terms.sections.usage.description"), items: items("terms.sections.usage.items") },
      { title: t("terms.sections.ai.title"), content: t("terms.sections.ai.content") },
      { title: t("terms.sections.liability.title"), content: t("terms.sections.liability.content", { appName: appName }) },
      { title: t("terms.sections.termination.title"), content: t("terms.sections.termination.content") },
      { title: t("terms.sections.changes.title"), content: t("terms.sections.changes.content") },
    ],
    contact: {
      title: t("terms.sections.contact.title"),
      description: t("terms.sections.contact.description"),
      info: {
        emailLabel: t("terms.sections.contact.emailLabel"),
        email: supportEmail,
        websiteLabel: t("terms.sections.contact.websiteLabel"),
        websiteUrl: `https://${appDomain}`,
      },
    },
  };

  return <AppTextPage text={text} lastUpdatedDate={new Date().toLocaleDateString()} />;
}
