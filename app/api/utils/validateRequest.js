import Ajv from 'ajv';
import { wrapValidator } from '#shared/tsUtils.js';
import addFormats from 'ajv-formats';
import { ValidationError } from '#errors';
import { HttpErrorStatus } from '#api/core/infrastructure/express/errors/HttpErrorStatus.js';
import createError from './Error.js';

const ajv = new Ajv({ allErrors: true });
ajv.addVocabulary(['tsType']);
const coercedAjv = new Ajv({ allErrors: true, coerceTypes: 'array' });
coercedAjv.addVocabulary(['tsType']);

addFormats(ajv);

// A request that does not match the endpoint's schema is malformed: 400, as it always was.
const toValidationError = ajvError => {
  const error = new ValidationError(
    ajvError.errors.map(({ instancePath, keyword, message }) => ({
      pointer: instancePath,
      code: keyword,
      template: message ?? keyword,
    })),
    { cause: ajvError }
  );
  HttpErrorStatus.assign(error, 400);
  return error;
};

const validateWith = async (ajvInstance, schema, req) => {
  try {
    // do not create a new schema based of this one, this creates a memory leak
    // https://ajv.js.org/guide/managing-schemas.html#using-ajv-instance-cache
    // eslint-disable-next-line no-param-reassign
    schema.$async = true;
    //
    const validator = wrapValidator(ajvInstance.compile(schema));
    await validator(req);
  } catch (e) {
    if (e instanceof Ajv.ValidationError) throw toValidationError(e);
    throw createError(e, 400);
  }
};

const createRequestValidator = ajvInstance => schema => async (req, _res, next) => {
  try {
    await validateWith(ajvInstance, schema, req);
    next();
  } catch (e) {
    next(e);
  }
};

export const validateAndCoerceRequest = createRequestValidator(coercedAjv);

export { ajv, coercedAjv, validateWith };

export default createRequestValidator(ajv);
