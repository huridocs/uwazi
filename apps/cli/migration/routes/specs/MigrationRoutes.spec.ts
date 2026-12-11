import { RouteRegistry } from '../../../routing/RouteRegistry.js';
import { MigrationRoutes } from '../../MigrationRoutes.js';

describe('MigrationRoutes', () => {
  it('should register cutover-to-postgres with no tenancy', () => {
    expect(MigrationRoutes.all().map(r => [r.command.join(' '), r.tenancy])).toEqual([
      ['cutover-to-postgres', 'none'],
    ]);
  });

  it('should need neither Redis nor the session store', () => {
    MigrationRoutes.all().forEach(r => expect(r.needs).toEqual({ redis: false, sessions: false }));
  });

  it('should take an empty request and reject unknown fields', () => {
    const [cutover] = MigrationRoutes.all();

    expect(cutover.request.parse({})).toEqual({});
    expect(() => cutover.request.parse({ force: true })).toThrow();
  });

  it('should merge --force and settle flags into the input', () => {
    const [cutover] = MigrationRoutes.all();

    expect(cutover.requestFromFlags?.({ force: true }, {})).toEqual({ force: true });
    expect(cutover.requestFromFlags?.({ 'settle-seconds': 30 }, {})).toEqual({
      settleSeconds: 30,
    });

    expect(cutover.input?.parse({})).toEqual({});
    expect(cutover.input?.parse({ force: true, settleSeconds: 30, settleTimeout: 60 })).toEqual({
      force: true,
      settleSeconds: 30,
      settleTimeout: 60,
    });
    // A cold migration (backend and workers stopped) skips the quiet wait.
    expect(cutover.input?.parse({ settleSeconds: 0 })).toEqual({ settleSeconds: 0 });
  });

  it('should be known to the uwazi binary', () => {
    expect(RouteRegistry.all().map(r => r.command.join(' '))).toContain('cutover-to-postgres');
  });
});
