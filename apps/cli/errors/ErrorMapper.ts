import { ZodError } from 'zod';
import { ApplicationError, ValidationError as ContractValidationError } from '#errors';
import type { Params } from '#errors';
import { DomainError } from '#api/core/domain/error/DomainError.js';
import { ValidationError } from '#api/core/domain/error/ValidationError.js';
import { ErrorPayload, ErrorPayloadCategory } from '../contracts/ErrorPayload.js';
import { ConfigMissing } from '../runtime/ConfigMissing.js';
import { ExitCode } from './ExitCode.js';
import { UsageError } from './UsageError.js';

/** Domain field name → request field or flag, so validation issues point at what the user sent. */
type FieldMap = Record<string, string>;

type ErrorClass = abstract new (...args: never[]) => ApplicationError<Params> | DomainError;

/** Checked in order: list a subclass before its parent. */
type ErrorCategoryMappings = [ErrorClass, ErrorPayloadCategory][];

type PayloadOptions = {
  fieldMap: FieldMap;
  errors: ErrorCategoryMappings;
  correlationId?: string;
};

type ValidationIssue = NonNullable<ErrorPayload['error']['validation']>[number];

const EXIT_CODE_BY_CATEGORY: Record<ErrorPayloadCategory, ExitCode> = {
  validation: ExitCode.Validation,
  not_found: ExitCode.NotFound,
  conflict: ExitCode.Conflict,
  rule_violation: ExitCode.RuleViolation,
  unexpected: ExitCode.Unexpected,
};

/** The one place that turns any thrown value into the CLI's exit code and error payload. */
class ErrorMapper {
  static toExitCode(error: unknown, errors: ErrorCategoryMappings): ExitCode {
    return ErrorMapper.exitCodeFor(ErrorMapper.categoryOf(error, errors));
  }

  static exitCodeFor(category: ErrorPayloadCategory): ExitCode {
    return EXIT_CODE_BY_CATEGORY[category];
  }

  static toPayload(
    error: unknown,
    { fieldMap, errors, correlationId }: PayloadOptions
  ): ErrorPayload {
    return {
      error: {
        ...(ErrorMapper.describeInvalid(error, fieldMap) ??
          ErrorMapper.describeFailure(error, errors)),
        ...(correlationId ? { correlationId } : {}),
      },
    };
  }

  /** Whether the backend refused the command, the kind of error the mappings categorise. */
  static isRefusal(error: unknown): error is ApplicationError | DomainError {
    return error instanceof ApplicationError || error instanceof DomainError;
  }

  private static categoryOf(error: unknown, errors: ErrorCategoryMappings): ErrorPayloadCategory {
    const match = errors.find(([errorClass]) => error instanceof errorClass);
    if (match) return match[1];

    if (
      error instanceof ZodError ||
      error instanceof UsageError ||
      error instanceof ContractValidationError
    ) {
      return 'validation';
    }
    if (error instanceof ApplicationError) return 'rule_violation';
    if (error instanceof DomainError) return error.category;
    return 'unexpected';
  }

  /** The caller sent something wrong: arguments, command line or a domain validation rule. */
  private static describeInvalid(
    error: unknown,
    fieldMap: FieldMap
  ): ErrorPayload['error'] | undefined {
    if (error instanceof ZodError) {
      return {
        code: 'validation.failed',
        category: 'validation',
        message: 'Invalid arguments',
        validation: error.issues.map(({ path, code, message }) =>
          ErrorMapper.issue({ field: path.join('.'), code, message }, fieldMap)
        ),
      };
    }

    if (error instanceof ContractValidationError) {
      return {
        code: error.code ?? 'validation.failed',
        category: 'validation',
        message: error.message,
        validation: error.errors.map(({ pointer, code, message }) =>
          ErrorMapper.issue({ field: ErrorMapper.domainPath(pointer), code, message }, fieldMap)
        ),
      };
    }

    if (error instanceof ValidationError) {
      const { instancePath = '', keyword, message } = error.asAJV();
      return {
        code: error.code,
        category: 'validation',
        message: error.message,
        validation: [ErrorMapper.issue({ field: instancePath, code: keyword, message }, fieldMap)],
      };
    }

    if (error instanceof UsageError) {
      return { code: error.code, category: 'validation', message: error.message };
    }

    return undefined;
  }

  private static describeFailure(
    error: unknown,
    errors: ErrorCategoryMappings
  ): ErrorPayload['error'] {
    if (ErrorMapper.isRefusal(error)) {
      return {
        code: error.code,
        category: ErrorMapper.categoryOf(error, errors),
        message: error.message,
      };
    }

    if (error instanceof ConfigMissing) {
      return {
        code: error.code,
        category: 'unexpected',
        message: error.message,
        details: { missing: error.missing },
      };
    }

    return {
      code: 'unexpected',
      category: 'unexpected',
      message: error instanceof Error ? error.message : String(error),
    };
  }

  /** `/values/0` → `values.0`, the form the field maps use. */
  private static domainPath(pointer: string) {
    return pointer.replace(/^\//, '').replaceAll('/', '.');
  }

  /** `issue.field` arrives as the domain path and leaves as what the user sent, when mapped. */
  private static issue(issue: ValidationIssue, fieldMap: FieldMap): ValidationIssue {
    return { ...issue, field: fieldMap[issue.field] ?? issue.field };
  }
}

export { ErrorMapper };
export type { ErrorCategoryMappings, FieldMap };
