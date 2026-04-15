import { useAppStore } from '../store/appStore';
import { messages, type MessageKey } from '../i18n/messages';

export function useLocale() {
  const appLanguage = useAppStore((state) => state.appLanguage);
  const dictionary = messages[appLanguage] ?? messages['en-US'];

  return {
    appLanguage,
    t: (key: MessageKey) => dictionary[key] ?? messages['en-US'][key]
  };
}
