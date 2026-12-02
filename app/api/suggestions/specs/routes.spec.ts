import type { Application, NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { ObjectId } from 'mongodb';
import waitForExpect from 'wait-for-expect';

import entities from '#api/entities/index.js';
import { search } from '#api/search/index.js';
import { suggestionsRoutes } from '#api/suggestions/routes.js';
import {
  factory,
  fixtures,
  shared6enId,
  stateFilterFixtures,
  suggestionSharedId6Enemy,
  suggestionSharedId6Title,
} from '#api/suggestions/specs/fixtures.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { iosocket, setUpApp, TestEmitSources } from '#api/utils/testingRoutes.js';
import { ModelNotReadyError } from '#api/services/informationextraction/errors.js';
import { Suggestions } from '../suggestions.js';

jest.mock(
  '../../utils/languageMiddleware.ts',
  () => (req: Request, _res: Response, next: NextFunction) => {
    req.language = 'en';
    next();
  }
);

/** Shared so a case can decide what training answers; `mock` prefix is what jest.mock allows. */
const mockTrainModel = jest.fn();

jest.mock('api/services/informationextraction/InformationExtraction', () => ({
  InformationExtraction: class IXMock {
    status = jest.fn().mockResolvedValue({ status: 'ready' });

    // Delegates at call time: the instance is built while importing the routes, before the
    // `const` above is initialised.
    trainModel = (...args: unknown[]) => mockTrainModel(...args);

    testModel = jest.fn().mockResolvedValue({ status: 'processing' });
  },
}));

let user: { _id: string; username: string; role: string } | undefined;
const getUser = () => user;

beforeEach(async () => {
  mockTrainModel.mockResolvedValue({ status: 'processing' });
  user = { _id: new ObjectId().toString(), username: 'user 1', role: 'admin' };
  jest.spyOn(search, 'indexEntities').mockImplementation(async () => Promise.resolve());
});

const app: Application = setUpApp(
  suggestionsRoutes,
  (req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = getUser();
    next();
  }
);

afterAll(async () => {
  await testingEnvironment.tearDown();
});

describe('suggestions routes', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp(fixtures);
    await testingEnvironment.runWithContext(async () => Suggestions.recomputeAllStates());
  });

  describe('validation', () => {
    it('should return a validation error if params are not valid', async () => {
      const invalidQuery = { additionParam: true };
      const response = await request(app).get('/api/suggestions/').query(invalidQuery);
      expect(response.status).toBe(400);
    });

    /** The sort order reaches the Postgres ORDER BY, so only a known direction may pass. */
    it('should return a validation error for a sort order that is not asc or desc', async () => {
      const response = await request(app)
        .get('/api/suggestions/')
        .query({
          filter: JSON.stringify({ extractorId: factory.id('age_extractor').toString() }),
          sort: JSON.stringify({ property: 'entityTitle', order: 'asc, (select 1/0)' }),
        });

      expect(response.status).toBe(400);
    });
  });
});

describe('POST /api/suggestions/status', () => {
  it('should return the status of the IX process', async () => {
    const response = await request(app)
      .post('/api/suggestions/status')
      .send({
        extractorId: factory.id('super_powers_extractor').toString(),
      })
      .expect(200);

    expect(response.body).toMatchObject({ status: 'ready' });
  });
});

describe('POST /api/suggestions/train', () => {
  it('should return the status of the IX process', async () => {
    const response = await request(app)
      .post('/api/suggestions/train')
      .send({ extractorId: factory.id('super_powers_extractor').toString() });
    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ status: 'processing' });
  });

  it('should accept suggestionsToFind', async () => {
    const response = await request(app)
      .post('/api/suggestions/train')
      .send({ extractorId: factory.id('super_powers_extractor').toString(), suggestionsToFind: 1 });
    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ status: 'processing' });
  });

  /**
   * A run already in flight is a conflict the user can act on, not a server failure — and the
   * route used to answer 500 for everything it caught (F52, F36's counterpart for training).
   */
  it('should answer 409 when a run already holds the model', async () => {
    mockTrainModel.mockRejectedValueOnce(new ModelNotReadyError('super_powers_extractor'));

    const response = await request(app)
      .post('/api/suggestions/train')
      .send({ extractorId: factory.id('super_powers_extractor').toString() });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      error: 'Model for extractor with ID super_powers_extractor is not ready.',
      type: 'MODEL_NOT_READY',
    });
  });

  it('should accept options.samplePolicy', async () => {
    const response = await request(app)
      .post('/api/suggestions/train')
      .send({
        extractorId: factory.id('super_powers_extractor').toString(),
        options: { samplePolicy: 'only_marked' },
      });
    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ status: 'processing' });
  });
});

describe('POST /api/suggestions/process', () => {
  it('should answer 409 when the model is not ready', async () => {
    const extractorId = factory.id('non_existing_extractor').toString();

    const response = await request(app)
      .post('/api/suggestions/process')
      .send({ extractorId, mode: 'process_extractor' });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      error: `Model for extractor with ID ${extractorId} is not ready.`,
      type: 'MODEL_NOT_READY',
    });
  });
});

describe('POST /api/suggestions/accept', () => {
  const expectEntityReindexed = (sharedId: string) => {
    expect(search.indexEntities).toHaveBeenCalledWith(
      expect.objectContaining({
        sharedId: expect.objectContaining({
          $in: expect.arrayContaining([sharedId]),
        }),
      })
    );
  };

  const suggestionsSuccess = async () =>
    waitForExpect(() => {
      expect(iosocket.emit).toHaveBeenCalledWith(
        'ACCEPT_SUGGESTION_SUCCESS',
        TestEmitSources.session
      );
      expect(iosocket.emit).toHaveBeenCalledTimes(1);
    });

  afterEach(() => {
    iosocket.emit.mockClear();
  });

  it('should update the suggestion for title in one language', async () => {
    await request(app)
      .post('/api/suggestions/accept')
      .send({
        suggestions: [
          {
            _id: suggestionSharedId6Title,
            sharedId: 'shared6',
            entityId: shared6enId,
          },
        ],
      })
      .expect(202);

    await suggestionsSuccess();

    const actualEntities = await testingEnvironment.runWithContext(async () =>
      entities.get({ sharedId: 'shared6' })
    );
    expect(actualEntities).toMatchObject([
      {
        title: 'The Penguin',
      },
      {
        title: 'Penguin',
      },
      {
        title: 'The Penguin',
      },
    ]);
    expectEntityReindexed('shared6');
  });

  it('should handle partial acceptance parameters for multiselects', async () => {
    await request(app)
      .post('/api/suggestions/accept')
      .send({
        suggestions: [
          {
            _id: factory.idString('multiSelectSuggestion2'),
            sharedId: 'entityWithSelects2',
            entityId: factory.idString('entityWithSelects2'),
            addedValues: ['1B'],
            removedValues: ['1A'],
          },
        ],
      })
      .expect(202);

    await suggestionsSuccess();

    const [entity] = await testingEnvironment.runWithContext(async () =>
      entities.get({ sharedId: 'entityWithSelects2' })
    );
    expect(entity.metadata!.property_multiselect).toEqual([
      { value: 'A', label: 'A' },
      { value: '1B', label: '1B', parent: { value: '1', label: '1' } },
    ]);
    expectEntityReindexed('entityWithSelects2');
  });

  it('should emit ACCEPT_SUGGESTION_SUCCESS event after accept suggestion finish with success', async () => {
    await request(app)
      .post('/api/suggestions/accept')
      .send({
        suggestions: [
          {
            _id: suggestionSharedId6Title,
            sharedId: 'shared6',
            entityId: shared6enId,
          },
        ],
      })
      .expect(202);

    await suggestionsSuccess();
  });

  it('should emit ACCEPT_SUGGESTION_ERROR event after accept suggestion finish with error', async () => {
    await request(app)
      .post('/api/suggestions/accept')
      .send({
        suggestions: [
          {
            _id: 'any',
            sharedId: 'any',
            entityId: 'any',
          },
        ],
      })
      .expect(202);

    await waitForExpect(() => {
      expect(iosocket.emit).toHaveBeenCalledWith(
        'ACCEPT_SUGGESTION_ERROR',
        TestEmitSources.session,
        expect.any(String)
      );

      expect(iosocket.emit).toHaveBeenCalledTimes(1);
    });
  });

  it.each([
    {
      case: 'a suggestion that does not exist',
      suggestions: [{ _id: new ObjectId().toString(), sharedId: 'shared6', entityId: shared6enId }],
      message: 'Suggestion(s) not found.',
    },
    {
      case: 'a batch spanning two extractors',
      suggestions: [
        { _id: suggestionSharedId6Title.toString(), sharedId: 'shared6', entityId: shared6enId },
        { _id: suggestionSharedId6Enemy.toString(), sharedId: 'shared6', entityId: shared6enId },
      ],
      message: 'All suggestions must come from the same extractor',
    },
  ])('should emit the reason "$message" for $case', async ({ suggestions, message }) => {
    await request(app).post('/api/suggestions/accept').send({ suggestions }).expect(202);

    await waitForExpect(() => {
      expect(iosocket.emit).toHaveBeenCalledWith(
        'ACCEPT_SUGGESTION_ERROR',
        TestEmitSources.session,
        message
      );
    });
  });
});

describe('aggregation routes', () => {
  describe('GET /api/suggestions/aggregation', () => {
    beforeAll(async () => {
      await testingEnvironment.setUp(stateFilterFixtures);
    });

    describe('validation', () => {
      it('should return a validation error if params are not valid', async () => {
        const invalidQuery = { additionParam: true };
        const response = await request(app).get('/api/suggestions/aggregation').query(invalidQuery);
        expect(response.status).toBe(400);

        const emptyQuery = {};
        const response2 = await request(app).get('/api/suggestions/aggregation').query(emptyQuery);
        expect(response2.status).toBe(400);
      });
    });

    it('should return the aggregation of suggestions', async () => {
      const response = await request(app)
        .get('/api/suggestions/aggregation')
        .query({
          extractorId: factory.id('test_extractor').toString(),
        })
        .expect(200);

      expect(response.body).toEqual({
        total: 18,
        labeled: 8,
        nonLabeled: 10,
        match: 4,
        mismatch: 10,
        obsolete: 2,
        error: 2,
        noContext: 12,
        nonProcessed: 0,
        useForTraining: 2,
        accuracy: 50,
      });
    });
  });
});
