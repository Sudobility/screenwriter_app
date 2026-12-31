import { useLocalization } from "../localization/localization";
import { AppTextPage, type TextPageContent } from "@sudobility/building_blocks";
import { useAppConfig } from "../config/app-config";

/**
 * Public "Privacy" page, built on `@sudobility/building_blocks`' `AppTextPage` — the same building block
 * `../sudojo_app`'s `PrivacyPage.tsx` uses, not this app's boilerplate copied as-is: content is adapted to
 * what this app actually does (Firebase email/password and Google sign-in plus the dev-only email bypass, AI review/polish
 * processing of screenplay content, offline `IndexedDB` local storage, no subscriptions/billing — this app
 * has none, unlike `sudojo_app`). Reasonable placeholder legal content, not reviewed by counsel.
 */
export function PrivacyPage() {
  const { t, tArray } = useLocalization(); const { appName, supportEmail, appDomain } = useAppConfig();
  const items = (key: string) => tArray(key);

  const text: TextPageContent = {
    title: t("privacy.title"),
    lastUpdated: t("privacy.lastUpdated"),
    sections: [
      { title: t("privacy.sections.introduction.title"), content: t("privacy.sections.introduction.content", { appName: appName }) },
      {
        title: t("privacy.sections.collection.title"),
        subsections: [
          { title: t("privacy.sections.collection.youProvide.title"), items: items("privacy.sections.collection.youProvide.items") },
          { title: t("privacy.sections.collection.automatic.title"), items: items("privacy.sections.collection.automatic.items") },
        ],
      },
      { title: t("privacy.sections.usage.title"), description: t("privacy.sections.usage.description"), items: items("privacy.sections.usage.items") },
      { title: t("privacy.sections.ai.title"), content: t("privacy.sections.ai.content", { appName: appName }) },
      { title: t("privacy.sections.storage.title"), content: t("privacy.sections.storage.content") },
      { title: t("privacy.sections.sharing.title"), description: t("privacy.sections.sharing.description"), items: items("privacy.sections.sharing.items") },
      { title: t("privacy.sections.retention.title"), content: t("privacy.sections.retention.content") },
      { title: t("privacy.sections.rights.title"), description: t("privacy.sections.rights.description"), items: items("privacy.sections.rights.items") },
      { title: t("privacy.sections.children.title"), content: t("privacy.sections.children.content") },
      { title: t("privacy.sections.changes.title"), content: t("privacy.sections.changes.content") },
    ],
    contact: {
      title: t("privacy.sections.contact.title"),
      description: t("privacy.sections.contact.description"),
      info: {
        emailLabel: t("privacy.sections.contact.emailLabel"),
        email: supportEmail,
        websiteLabel: t("privacy.sections.contact.websiteLabel"),
        websiteUrl: `https://${appDomain}`,
      },
    },
  };

  return <AppTextPage text={text} lastUpdatedDate={new Date().toLocaleDateString()} />;
}
