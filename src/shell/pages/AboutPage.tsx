import { Link } from "react-router-dom";
import { useLocalization } from "../localization/localization";
import { Heading, Section, Text } from "@sudobility/components";
import { useLang } from "../index";
import { useAppConfig } from "../config/app-config";

/** Public "About" page. No precedent in `../music_app` or `../sudojo_app` — designed fresh from
 * `HomePage`'s own `Section`/`Heading`/`Text` idiom, linking onward to Docs and Resources. */
export function AboutPage() {
  const { t } = useLocalization(); const { appName } = useAppConfig();
  const lang = useLang();

  return (
    <Section spacing="3xl">
      <div className="mx-auto max-w-2xl">
        <Heading level={1} size="3xl" weight="bold">
          {t("about.title", { appName: appName })}
        </Heading>
        <Text as="p" size="lg" color="muted" className="mt-4">
          {t("about.lead", { appName: appName })}
        </Text>
        <Text as="p" className="mt-6">
          {t("about.body", { appName: appName })}
        </Text>
        <div className="mt-8 flex flex-wrap gap-4 text-sm">
          <Link to={`/${lang}/docs`} className="font-medium text-primary hover:underline">
            {t("about.readDocs")}
          </Link>
          <Link to={`/${lang}/resources`} className="font-medium text-primary hover:underline">
            {t("about.seeResources")}
          </Link>
        </div>
      </div>
    </Section>
  );
}
