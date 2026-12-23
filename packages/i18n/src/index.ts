import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import i18next from 'i18next';
import Backend from 'i18next-fs-backend';
import * as middleware from 'i18next-http-middleware';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export const setupI18n = async (): Promise<void> => {
  await i18next.use(Backend).init({
    lng: 'en',
    fallbackLng: 'en',
    debug: false,
    backend: {
      loadPath: join(__dirname, '../locales/{{lng}}/{{ns}}.json'),
    },
    interpolation: {
      escapeValue: false,
    },
  });
};

export const i18nMiddleware = middleware.handle(i18next);
