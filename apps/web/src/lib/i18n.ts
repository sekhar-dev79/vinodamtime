import { translate } from '@vinodam/localization';
import { useAppStore } from '../state/useAppStore';

export function useT() {
  const locale = useAppStore((s) => s.preferences.locale);
  return {
    locale,
    t: (key: string, params?: Record<string, string | number>) => translate(locale, key, params),
  };
}
