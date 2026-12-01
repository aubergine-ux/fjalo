# Contributing to Fjalo

Thank you for helping. Fjalo is small on purpose: two languages, done carefully. The most valuable contributions come from people who speak Albanian or Slovak natively.

## Ways to help

**Review the course.** Every sentence starts as a draft and stays one until a native speaker has checked it. Pick a unit, read it, fix what sounds wrong, and mark what you checked as reviewed. See [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md).

**Report a wrong translation.** If something is wrong or unnatural, open a ["Wrong translation" issue](https://github.com/aubergine-ux/fjalo/issues/new?template=wrong-translation.yml). You do not need to know how to fix it.

**Record audio.** Human recordings replace synthesized speech. Gheg has no synthesized audio at all, so Gheg recordings matter most. The app has a recording mode; the content guide explains how to use it.

**Translate the app.** Interface strings live in `src/i18n/locales/`. English, Albanian and Slovak are maintained.

**Fix bugs and build features.** See the development setup in the README. Open an issue before starting anything large.

## Ground rules

- Fjalo stays offline. No accounts, analytics, ads or network calls.
- Content is written for each language, not machine-translated. If you are not sure a sentence is natural, leave it as a draft and say so in the pull request.
- Only mark an item as reviewed if you are a native speaker of that language (and of that dialect, for Gheg) and you personally checked it.
- Keep pull requests focused: one unit, one fix or one feature.

## Before you open a pull request

```sh
npm test                   # unit tests
npm run typecheck
npm run content:validate   # if you touched content/
```

Commit messages follow a short conventional style:

```
feat: add streak freeze
fix: accept typed apostrophes in answers
content: add Slovak unit 3 (family)
docs: explain feedback rules
```

## Licences

Code is MIT. Course content, including audio you record, is CC BY-SA 4.0. By contributing you agree to license your work under the licence that applies.

## Conduct

Be kind and patient. People here are learning each other's languages.
