import { ApplicationError } from '#errors';

export class PageNotFoundError extends ApplicationError<{ sharedId: string }> {
  constructor(sharedId: string) {
    super({
      code: 'page.page_not_found',
      template: 'Page with sharedId "{sharedId}" was not found',
      params: { sharedId },
    });
  }
}

export class PageReleaseNotFoundError extends ApplicationError<{
  version: number;
  pageId: string;
}> {
  constructor(pageId: string, version: number) {
    super({
      code: 'page.release_not_found',
      template: 'Release version {version} for page "{pageId}" was not found',
      params: { version, pageId },
    });
  }
}

export class InvalidPageReleaseError extends ApplicationError {
  constructor({ code, template }: { code: string; template: string }) {
    super({ code, template });
  }

  static withoutMessage() {
    return new InvalidPageReleaseError({
      code: 'page.invalid_release.without_message',
      template: 'Release message is required',
    });
  }

  static withoutSharedId() {
    return new InvalidPageReleaseError({
      code: 'page.invalid_release.without_shared_id',
      template: 'Page must have a sharedId to publish',
    });
  }
}

export class PageLocaleNotFoundError extends ApplicationError<{ language: string }> {
  constructor(language: string) {
    super({
      code: 'page.locale_not_found',
      template: 'Locale "{language}" was not found on this page',
      params: { language },
    });
  }
}

export class CannotRemoveLastLocaleError extends ApplicationError {
  constructor() {
    super({
      code: 'page.cannot_remove_last_locale',
      template: 'Cannot remove the last locale from a page',
    });
  }
}

export class UnknownPageLanguageKeysError extends ApplicationError<{ keys: string }> {
  constructor(keys: string[]) {
    super({
      code: 'page.unknown_language_keys',
      template: 'Unknown language keys: {keys}',
      params: { keys: keys.join(', ') },
    });
  }
}

export class PageUnauthorizedError extends ApplicationError {
  constructor() {
    super({ code: 'page.unauthorized', template: 'Unauthorized' });
  }
}

export class PageInUseByTemplatesError extends ApplicationError<{ templateNames: string }> {
  constructor(templateNames: string[]) {
    super({
      code: 'page.in_use_by_templates',
      template:
        'This page is in use by the following templates: {templateNames}. Remove the page from the templates before trying again.',
      params: { templateNames: templateNames.join(', ') },
    });
  }
}
