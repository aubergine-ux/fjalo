# Translating the interface

The app's interface (buttons, settings, messages) is separate from the courses. It is available in English, Albanian and Slovak.

Strings live in `src/i18n/locales/`:

```
en.json   source language
sq.json   Albanian
sk.json   Slovak
```

The files use the i18next JSON format (version 4). Plural forms are separate keys with a suffix: English and Albanian use `_one` and `_other`; Slovak uses `_one`, `_few`, `_many` and `_other`. Text in double braces, such as `{{count}}`, is a placeholder and must stay as it is.

`npm test` checks that every translation has all strings, all plural forms of its language, and the same placeholders as English.

The Albanian and Slovak interface translations were written together with the app and, like the courses, have not been reviewed by native speakers yet. Corrections are welcome.

## Fixing a translation

Edit the JSON file and open a pull request, or use Weblate once the project is connected (below).

## Adding an interface language

1. Copy `en.json` to `<code>.json` and translate the values.
2. Register the language in `src/i18n/index.ts` (`UI_LOCALES` and `resources`).
3. Add it to the language choice in `app/settings.tsx`.
4. Add it to the test in `src/i18n/__tests__/locales.test.ts`.

## Weblate

The files are laid out so that [Weblate](https://weblate.org) can manage them. Hosted Weblate is free for open source projects. To connect the repository:

1. Sign in at <https://hosted.weblate.org>, create a project named `fjalo`, and request the free "libre" plan.
2. Add a component with these settings:

   | Setting | Value |
   | --- | --- |
   | Source code repository | `https://github.com/aubergine-ux/fjalo.git` |
   | Repository branch | `main` |
   | File format | i18next JSON file v4 |
   | File mask | `src/i18n/locales/*.json` |
   | Monolingual base language file | `src/i18n/locales/en.json` |
   | Translation license | MIT |

3. Install the Weblate GitHub app or add the Weblate push user as a collaborator, so translations come back as pull requests.
4. Add the translation status badge to the README:

   ```md
   [![Translation status](https://hosted.weblate.org/widget/fjalo/svg-badge.svg)](https://hosted.weblate.org/engage/fjalo/)
   ```

Course content is not translated through Weblate. See [CONTENT_GUIDE.md](CONTENT_GUIDE.md) for that.
