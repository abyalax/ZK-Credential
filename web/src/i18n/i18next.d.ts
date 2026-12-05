import 'i18next';
import enCommon from './locales/en/common.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: {
      common: typeof enCommon;
    };
    defaultNS: 'common';
  }
}
