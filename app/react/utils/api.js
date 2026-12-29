import { redirect } from 'react-router';
import { isClient } from '#app/utils/index.js';
import { notify } from '#app/Notifications/actions/notificationsActions.js';
import { store } from '#app/store.js';
import { loadingProgressBar as loadingBar } from '#app/App/LoadingProgressBar.js';
import { t } from '#app/I18N/index.js';
import { translateErrorMessage } from '#V2/shared/translateErrorMessage.js';

import { isAuthPath, loginUrl, rememberReturnPath } from '#shared/authReturn.js';
import { APIURL } from '../config.js';
import request from '../../shared/JSONRequest.js';

let API_URL = APIURL;
let language;

const doneLoading = data => {
  loadingBar.done();
  return data;
};

const isNonUsualApiError = error => error.status && ![401, 404, 409, 500].includes(error.status);

const errorMessages = [
  {
    key: /PayloadTooLargeError: request entity too large/g,
    message: 'Request data too large. Please review text length in property values',
  },
  {
    key: /ERROR Failed to index documents: (.+)/g,
    message: 'Failed to index documents: {0} ',
  },
];

function extractMessageFromError(error) {
  if (!error.json.error) {
    return `${t('System', 'An error has occurred', null, false)}${error.json.requestId ? `, ${t('System', 'it has been logged with request id #', null, false)}${error.json.requestId}.` : '.'}`;
  }

  const errorMessage = errorMessages.find(errorExpression =>
    error.json.error.match(errorExpression.key)
  );
  if (errorMessage) {
    const matches = errorMessage.key.exec(error.json.error);
    let finalMessage = t('System', errorMessage.message, null, false);
    for (let i = 0; i < matches.length - 1; i += 1) {
      finalMessage = finalMessage.replace(`{${i}}`, matches[1]);
    }
    return finalMessage;
  }

  const translatedError = t('System', error.json.error, null, false);

  if (translatedError !== error.json.error) {
    return translatedError;
  }

  return `${t('System', 'An error has occurred', null, false)}${error.json.requestId ? `, ${t('System', 'it has been logged with request id #', null, false)}${error.json.requestId}.` : '.'}`;
}

const translateKey = (key, text) => t('System', key, text, false);

const translateError = json =>
  translateErrorMessage(json, translateKey) ?? t('System', json.error, null, false);

function extractMessageFromValidation(error) {
  if (!error.json.validations) {
    return translateError(error.json);
  }

  const translatedError = translateError(error.json);
  return error.json.validations.reduce((message, validationError, index) => {
    const separator = index < error.json.validations.length - 1 ? ',' : '';
    return `${message} ${t('System', validationError.instancePath, null, false)} ${t('System', validationError.message, null, false)}${separator}`;
  }, `${translatedError}: `);
}

// eslint-disable-next-line max-statements
const handleErrorStatus = error => {
  let errorMessage;
  switch (error.status || true) {
    case 400:
    case 422: {
      errorMessage = extractMessageFromValidation(error);
      store.dispatch(notify(extractMessageFromValidation(error), 'danger'));
      break;
    }

    case 401: {
      if (!isClient || isAuthPath(window.location.pathname)) {
        redirect('/login');
        break;
      }
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      rememberReturnPath(current);
      const destination = loginUrl(current);
      redirect(destination);
      window.location.assign(destination);
      break;
    }

    case 404:
      redirect('/404');
      break;

    case 409: {
      errorMessage = error.json.error;
      store.dispatch(notify(translateError(error.json), 'warning'));
      break;
    }

    case 500: {
      errorMessage = extractMessageFromError(error);
      store.dispatch(notify(extractMessageFromError(error), 'danger'));
      break;
    }

    case isNonUsualApiError(error): {
      errorMessage = error.json.prettyMessage || error.json.error;
      store.dispatch(
        notify(
          translateErrorMessage(error.json, translateKey) ??
            t('System', error.json.prettyMessage || error.json.error, null, false),
          'danger'
        )
      );
      break;
    }

    case error instanceof TypeError: {
      errorMessage = 'Could not reach server. Please try again later.';
      store.dispatch(
        notify(
          t('System', 'Could not reach server. Please try again later.', null, false),
          'danger'
        )
      );
      break;
    }

    default: {
      if (error.json?.error) {
        errorMessage = translateError(error.json);
        store.dispatch(notify(errorMessage, 'danger'));
      } else {
        errorMessage = 'An error occurred';
        store.dispatch(notify(t('System', 'An error occurred', null, false), 'danger'));
      }
    }
  }

  return errorMessage;
};

const handleError = async (e, endpoint) => {
  const error = e;
  error.endpoint = endpoint;

  if (!isClient) {
    return Promise.reject(error);
  }

  doneLoading();

  handleErrorStatus(error);
  return Promise.reject(error);
};

const _request = (url, req, method) => {
  const headers = {
    'Content-Language': language,
    ...req.headers,
    'X-Requested-With': 'XMLHttpRequest',
  };

  loadingBar.start();

  return request[method](API_URL + url, req.data, headers)
    .then(doneLoading)
    .catch(async e => {
      await handleError(e, { url, method });
    });
};

const api = {
  get: (url, req = {}) => _request(url, req, 'get'),
  post: (url, req = {}) => _request(url, req, 'post'),
  put: (url, req = {}) => _request(url, req, 'put'),
  delete: (url, req = {}) => _request(url, req, 'delete'),
  cookie(c) {
    request.cookie(c);
  },
  locale(locale) {
    language = locale;
  },
  APIURL(url) {
    API_URL = url;
  },
};

export { api };
