import { z } from 'zod';
import { CliContext } from '../../pipeline/CliContext.js';
import { ControllerMiddleware } from '../ControllerMiddleware.js';
import { Route } from '../Route.js';

const route = (
  handle: Route['handle'],
  needs: Route['needs'] = { redis: false, sessions: false }
): Route => ({
  command: ['things', 'list'],
  describe: 'List things',
  tenancy: 'none',
  needs,
  request: z.object({}),
  fieldMap: {},
  handle,
});

const replicaRoute = (handle: Route['handle']) =>
  route(handle, { redis: false, sessions: false, database: 'replica' });

/** What PostgreSQL raises when a replica cancels a query that blocks replaying the primary's changes. */
const recoveryConflict = () =>
  Object.assign(new Error('canceling statement due to conflict with recovery'), { code: '40001' });

describe('ControllerMiddleware', () => {
  it('should call the route with the context input and store its result', async () => {
    const handle = jest.fn().mockResolvedValue([{ id: 1 }]);
    const context: CliContext = { route: 'things list', input: { tenant: 'a' }, json: false };
    const next = jest.fn().mockResolvedValue(undefined);

    await new ControllerMiddleware(route(handle)).handle(context, next);

    expect(handle).toHaveBeenCalledWith({ tenant: 'a' });
    expect(context.result).toEqual([{ id: 1 }]);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('should let route errors propagate', async () => {
    const context: CliContext = { route: 'things list', input: {}, json: false };

    await expect(
      new ControllerMiddleware(route(jest.fn().mockRejectedValue(new Error('boom')))).handle(
        context,
        jest.fn()
      )
    ).rejects.toThrow('boom');
  });

  describe('when the replica cancels the read', () => {
    const context = (): CliContext => ({ route: 'things list', input: {}, json: false });

    it('should run a replica route once more', async () => {
      const handle = jest.fn().mockRejectedValueOnce(recoveryConflict()).mockResolvedValue(['ok']);
      const ctx = context();

      await new ControllerMiddleware(replicaRoute(handle)).handle(ctx, jest.fn());

      expect(handle).toHaveBeenCalledTimes(2);
      expect(ctx.result).toEqual(['ok']);
    });

    it('should give up when the retry is cancelled too', async () => {
      const handle = jest.fn().mockRejectedValue(recoveryConflict());

      await expect(
        new ControllerMiddleware(replicaRoute(handle)).handle(context(), jest.fn())
      ).rejects.toThrow('conflict with recovery');
      expect(handle).toHaveBeenCalledTimes(2);
    });

    it('should not run a primary route again', async () => {
      const handle = jest.fn().mockRejectedValue(recoveryConflict());

      await expect(
        new ControllerMiddleware(route(handle)).handle(context(), jest.fn())
      ).rejects.toThrow('conflict with recovery');
      expect(handle).toHaveBeenCalledTimes(1);
    });

    it('should not run a replica route again for other errors', async () => {
      const handle = jest.fn().mockRejectedValue(new Error('boom'));

      await expect(
        new ControllerMiddleware(replicaRoute(handle)).handle(context(), jest.fn())
      ).rejects.toThrow('boom');
      expect(handle).toHaveBeenCalledTimes(1);
    });
  });
});
