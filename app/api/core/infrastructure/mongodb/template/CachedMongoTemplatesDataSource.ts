import {
  DefaultTemplateNotFoundError,
  TemplateDoesNotExistError,
} from '../../../domain/template/errors.js';
import { Template } from '../../../domain/template/Template.js';
import { ResultType } from '../../../libs/Result.js';
import {
  MongoTemplatesDataSource,
  MongoTemplatesDataSourceDeps,
} from './MongoTemplatesDataSource.js';

export class CachedMongoTemplatesDataSource extends MongoTemplatesDataSource {
  private cache = new Map<string, ResultType<Template, TemplateDoesNotExistError>>();

  private cachedDefault?: ResultType<Template, DefaultTemplateNotFoundError>;

  constructor(deps: MongoTemplatesDataSourceDeps) {
    super(deps);
    deps.transactionManager.onCommitted(async () => {
      this.cache.clear();
      this.cachedDefault = undefined;
    });
  }

  override async getById(id: string) {
    const cached = this.cache.get(id);
    if (cached) {
      return cached;
    }

    const result = await super.getById(id);

    if (result.isOk()) {
      this.cache.set(id, result);
    }

    return result;
  }

  override async getDefaultTemplate() {
    if (this.cachedDefault) {
      return this.cachedDefault;
    }

    const result = await super.getDefaultTemplate();

    if (result.isOk()) {
      this.cachedDefault = result;
    }

    return result;
  }
}
