import { UsageRoutes } from '../../UsageRoutes.js';

describe('UsageRoutes', () => {
  it('should register usage report for one tenant or every tenant', () => {
    expect(UsageRoutes.all().map(r => [r.command.join(' '), r.tenancy])).toEqual([
      ['usage report', 'single-or-all'],
    ]);
  });

  it('should need the session store and a PostgreSQL replica, not Redis', () => {
    UsageRoutes.all().forEach(r =>
      expect(r.needs).toEqual({ redis: false, sessions: true, database: 'replica' })
    );
  });

  it('should take an empty request and reject unknown fields, tenant included', () => {
    const [report] = UsageRoutes.all();

    expect(report.request.parse({})).toEqual({});
    expect(() => report.request.parse({ tenant: 'acme' })).toThrow();
  });
});
