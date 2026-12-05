import { getRequestConfig } from "next-intl/server";
import { getUiLocale } from "./current";

// The language comes from the `dms_locale` cookie (D-081); URLs carry no locale prefix.
// Training content (D-089) lives in its own files, under the `training` namespace.
export default getRequestConfig(async () => {
  const locale = await getUiLocale();
  const [ui, training] = await Promise.all([import(`../../messages/${locale}.json`), import(`../../messages/training/${locale}.json`)]);
  return {
    locale,
    messages: { ...ui.default, training: training.default },
    timeZone: "Europe/Paris",
  };
});
