// A stand-in for api.i18n: it reads `messages`, keyed by the English, fills
// `{name}` placeholders the way core does, and records every key asked for.

import type { SafelightAPI } from "../../src/safelight";

const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export function fakeI18n({ language = "en", messages = {} as Record<string, string> } = {}) {
  /** Every key the extension asked api.i18n for, in any language. */
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const i18n: SafelightAPI["i18n"] = {
    t,
    useT: () => t,
    language: () => language,
    useLanguage: () => language,
    onChange: () => () => {},
  };
  return { i18n, asked };
}
