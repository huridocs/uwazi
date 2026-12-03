import { Readable } from 'stream';
import type { Argv } from 'yargs';
import { z } from 'zod';
import { ApplicationError } from '#errors';
import { EventEmitterFactory } from '#api/core/libs/eventEmitter/EventEmitterFactory.js';
import { CliApplication } from '../CliApplication.js';
import { ExitCode } from '../errors/ExitCode.js';
import { LazyModule } from '../routing/LazyModule.js';
import { Route, type CliArgv } from '../routing/Route.js';
import { MemoryStream } from '../testing/MemoryStream.js';

class ThingExists extends ApplicationError {
  constructor() {
    super({ code: 'thing.exists', template: 'Thing already exists' });
  }
}

const listThings = (handle: Route['handle']): Route => ({
  command: ['things', 'list'],
  describe: 'List things',
  tenancy: 'none',
  needs: { redis: true, sessions: false },
  request: z.object({ name: z.string() }).strict(),
  fieldMap: {},
  errors: new LazyModule(async () => [[ThingExists, 'conflict']]),
  handle,
});

const setUp = (
  route: Route,
  env: Record<string, string | undefined> = { NODE_ENV: 'test' },
  stdin: Readable = Readable.from([])
) => {
  const stdout = new MemoryStream();
  const stderr = new MemoryStream();
  const connections = {
    open: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
  };
  const app = new CliApplication({ routes: [route], connections, stdout, stderr, stdin, env });
  return { app, stdout, stderr, connections };
};

const request = (value: unknown) => ['--request', JSON.stringify(value)];

describe('CliApplication', () => {
  it('should run the route with the --request JSON and print its result as JSON', async () => {
    const handle = jest.fn().mockResolvedValue([{ name: 'a' }]);
    const { app, stdout, stderr, connections } = setUp(listThings(handle));

    const exitCode = await app.run(['things', 'list', ...request({ name: 'a' })]);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(handle).toHaveBeenCalledWith({ name: 'a' });
    expect(JSON.parse(stdout.text)).toEqual([{ name: 'a' }]);
    expect(stderr.text).toBe('');
    expect(connections.open).toHaveBeenCalledWith({ redis: true, sessions: false });
    expect(connections.close).toHaveBeenCalledTimes(1);
  });

  it('should register every V2 listener before running a command', async () => {
    const registered = (eventName: string) =>
      [...(EventEmitterFactory.registry.getListeners(eventName) ?? [])].map(l => l.name).sort();
    let whileRunning: string[] = [];
    const handle = jest.fn().mockImplementation(async () => {
      whileRunning = registered('SettingsChangedEvent');
      return [];
    });
    const { app } = setUp(listThings(handle));

    await app.run(['things', 'list', ...request({ name: 'a' })]);

    expect(whileRunning).toEqual([
      'BroadcastSettingsChanged',
      'QueueSegmentationsOnFeatureEnabled',
    ]);
  });

  it('should read the request from stdin with --request -', async () => {
    const handle = jest.fn().mockResolvedValue([]);
    const { app } = setUp(listThings(handle), undefined, Readable.from(['{"name":', '"a"}']));

    const exitCode = await app.run(['things', 'list', '--request', '-']);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(handle).toHaveBeenCalledWith({ name: 'a' });
  });

  it('should merge a route flag into the request before running', async () => {
    const handle = jest.fn().mockResolvedValue('ok');
    const route: Route = {
      ...listThings(handle),
      request: z.object({ force: z.boolean().optional() }).strict(),
      options: (y: Argv) =>
        y.option('force', { type: 'boolean', default: false, describe: 'force it' }),
      requestFromFlags: (argv: CliArgv, req: unknown) =>
        argv.force ? { ...(req as Record<string, unknown>), force: true } : req,
    };
    const { app, connections } = setUp(route);

    const exitCode = await app.run(['things', 'list', '--force']);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(handle).toHaveBeenCalledWith({ force: true });
    expect(connections.open).toHaveBeenCalled();
  });

  it('should parse a route flag with an input schema separate from the request', async () => {
    const handle = jest.fn().mockResolvedValue('ok');
    const route: Route = {
      ...listThings(handle),
      request: z.object({}).strict(),
      input: z.object({ archived: z.boolean() }).strict(),
      options: (y: Argv) =>
        y.option('archived', { type: 'boolean', default: false, describe: 'archived' }),
      requestFromFlags: (argv: CliArgv, req: unknown) => ({
        ...(req as Record<string, unknown>),
        archived: Boolean(argv.archived),
      }),
    };
    const { app, stdout } = setUp(route);

    const exitCode = await app.run(['things', 'list', '--archived']);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(handle).toHaveBeenCalledWith({ archived: true });
    expect(JSON.parse(stdout.text)).toBe('ok');
  });

  it('should keep a route flag out of the --request schema', async () => {
    const handle = jest.fn();
    const route: Route = {
      ...listThings(handle),
      request: z.object({}).strict(),
      input: z.object({ archived: z.boolean() }).strict(),
      options: (y: Argv) =>
        y.option('archived', { type: 'boolean', default: false, describe: 'archived' }),
      requestFromFlags: (argv: CliArgv, req: unknown) => ({
        ...(req as Record<string, unknown>),
        archived: Boolean(argv.archived),
      }),
    };
    const { app, stderr, connections } = setUp(route);

    const exitCode = await app.run(['things', 'list', '--request', '{"archived":true}']);

    expect(exitCode).toBe(ExitCode.Validation);
    expect(JSON.parse(stderr.text).error).toMatchObject({ code: 'validation.failed' });
    expect(connections.open).not.toHaveBeenCalled();
  });

  it('should treat a missing --request as an empty object', async () => {
    const handle = jest.fn().mockResolvedValue([]);
    const { app } = setUp({ ...listThings(handle), request: z.object({}).strict() });

    const exitCode = await app.run(['things', 'list']);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(handle).toHaveBeenCalledWith({});
  });

  it('should print a human-readable result with --pretty', async () => {
    const { app, stdout } = setUp(listThings(jest.fn().mockResolvedValue([{ name: 'a' }])));

    await app.run(['things', 'list', ...request({ name: 'a' }), '--pretty']);

    expect(stdout.text).toBe('name\na\n');
  });

  it('should map a route error to its exit code and payload, and still close', async () => {
    const { app, stdout, stderr, connections } = setUp(
      listThings(jest.fn().mockRejectedValue(new ThingExists()))
    );

    const exitCode = await app.run(['things', 'list', ...request({ name: 'a' })]);

    expect(exitCode).toBe(ExitCode.Conflict);
    expect(stdout.text).toBe('');
    expect(JSON.parse(stderr.text)).toEqual({
      error: { code: 'thing.exists', category: 'conflict', message: 'Thing already exists' },
    });
    expect(connections.close).toHaveBeenCalledTimes(1);
  });

  it('should reject an invalid request with the request field before connecting', async () => {
    const { app, stderr, connections } = setUp(listThings(jest.fn()));

    const exitCode = await app.run(['things', 'list', ...request({ name: 1 })]);

    expect(exitCode).toBe(ExitCode.Validation);
    expect(JSON.parse(stderr.text).error.validation).toEqual([
      expect.objectContaining({ field: 'name' }),
    ]);
    expect(connections.open).not.toHaveBeenCalled();
  });

  it('should reject a request that is not JSON as a usage error before connecting', async () => {
    const { app, stderr, connections } = setUp(listThings(jest.fn()));

    const exitCode = await app.run(['things', 'list', '--request', '{name:']);

    expect(exitCode).toBe(ExitCode.Validation);
    expect(JSON.parse(stderr.text).error).toMatchObject({
      code: 'usage.invalid',
      message: expect.stringContaining('--request'),
    });
    expect(connections.open).not.toHaveBeenCalled();
  });

  it('should print the request JSON schema with --schema, without connecting', async () => {
    const handle = jest.fn();
    const { app, stdout, connections } = setUp(listThings(handle));

    const exitCode = await app.run(['things', 'list', '--schema']);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(JSON.parse(stdout.text)).toMatchObject({
      type: 'object',
      properties: { name: { type: 'string' } },
      required: ['name'],
      additionalProperties: false,
    });
    expect(handle).not.toHaveBeenCalled();
    expect(connections.open).not.toHaveBeenCalled();
  });

  it('should fail with config.missing in production before connecting', async () => {
    const { app, stderr, connections } = setUp(listThings(jest.fn()), {
      NODE_ENV: 'production',
    });

    const exitCode = await app.run(['things', 'list', ...request({ name: 'a' })]);

    expect(exitCode).toBe(ExitCode.Unexpected);
    expect(JSON.parse(stderr.text).error).toMatchObject({
      code: 'config.missing',
      details: { missing: expect.arrayContaining(['MONGO_URI', 'REDIS_HOST']) },
    });
    expect(connections.open).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown command', ['nope']],
    ['a missing command', []],
    ['a missing subcommand', ['things']],
    ['an unknown option', ['things', 'list', '--name', 'a']],
  ])('should report %s as a JSON usage error on stderr', async (_case, argv) => {
    const { app, stdout, stderr, connections } = setUp(listThings(jest.fn()));

    const exitCode = await app.run(argv);

    expect(exitCode).toBe(ExitCode.Validation);
    expect(stdout.text).toBe('');
    expect(JSON.parse(stderr.text).error).toMatchObject({
      code: 'usage.invalid',
      category: 'validation',
    });
    expect(connections.open).not.toHaveBeenCalled();
  });

  it('should report a usage error in human form with --pretty', async () => {
    const { app, stderr } = setUp(listThings(jest.fn()));

    await app.run(['nope', '--pretty']);

    expect(stderr.text).toContain('error: ');
    expect(stderr.text).toContain('[usage.invalid]');
    expect(() => JSON.parse(stderr.text)).toThrow();
  });

  it('should exit with the first failure when a result spans tenants', async () => {
    const perTenant = {
      results: [{ tenant: 'a', data: [] }],
      errors: [{ tenant: 'b', error: { code: 'x', category: 'not_found', message: 'm' } }],
    };
    const { app, stdout } = setUp(listThings(jest.fn().mockResolvedValue(perTenant)));

    const exitCode = await app.run(['things', 'list', ...request({ name: 'a' })]);

    expect(exitCode).toBe(ExitCode.NotFound);
    expect(JSON.parse(stdout.text)).toEqual(perTenant);
  });

  describe('tenant flags', () => {
    const scoped = (tenancy: Route['tenancy']): Route => ({
      ...listThings(jest.fn()),
      tenancy,
      request: z.object({}),
    });

    it.each([
      ['single', ['things', 'list']],
      ['single-or-all', ['things', 'list']],
      ['single-or-all', ['things', 'list', '--tenant', 'a', '--all-tenants']],
    ] as const)('should reject a bad selection for %s before connecting', async (tenancy, argv) => {
      const { app, stderr, connections } = setUp(scoped(tenancy));

      const exitCode = await app.run([...argv]);

      expect(exitCode).toBe(ExitCode.Validation);
      expect(JSON.parse(stderr.text).error.validation).toEqual([
        expect.objectContaining({ field: '--tenant' }),
      ]);
      expect(connections.open).not.toHaveBeenCalled();
    });

    it('should not offer --all-tenants to single-tenant commands', async () => {
      const { app, stderr } = setUp(scoped('single'));

      const exitCode = await app.run(['things', 'list', '--all-tenants']);

      expect(exitCode).toBe(ExitCode.Validation);
      expect(JSON.parse(stderr.text).error.code).toBe('usage.invalid');
    });

    it('should not offer tenant flags to commands that are not tenant-scoped', async () => {
      const { app, stderr } = setUp(scoped('none'));

      const exitCode = await app.run(['things', 'list', '--tenant', 'a']);

      expect(exitCode).toBe(ExitCode.Validation);
      expect(JSON.parse(stderr.text).error.code).toBe('usage.invalid');
    });
  });

  it('should call route methods on the route itself, keeping `this`', async () => {
    class ClassRoute implements Route<{ name: string }, string> {
      readonly command = ['things', 'show'];

      readonly describe = 'Show a thing';

      readonly tenancy = 'none';

      readonly needs = { redis: false, sessions: false };

      readonly request = z.object({ name: z.string() });

      readonly fieldMap = {};

      private readonly prefix = 'shown:';

      async handle(input: { name: string }) {
        return `${this.prefix}${input.name}`;
      }
    }
    const { app, stdout } = setUp(new ClassRoute());

    const exitCode = await app.run(['things', 'show', ...request({ name: 'acme' })]);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(JSON.parse(stdout.text)).toBe('shown:acme');
  });

  it('should reject any command when no routes are registered', async () => {
    const stderr = new MemoryStream();
    const app = new CliApplication({ routes: [], stdout: new MemoryStream(), stderr });

    const exitCode = await app.run(['anything']);

    expect(exitCode).toBe(ExitCode.Validation);
    expect(JSON.parse(stderr.text).error.code).toBe('usage.invalid');
  });

  it('should resolve a three-word command through nested groups', async () => {
    const handle = jest.fn().mockResolvedValue({ restored: true });
    const { app, stdout } = setUp({
      ...listThings(handle),
      command: ['db', 'blank-state', 'dump'],
      request: z.object({}).strict(),
    });

    const exitCode = await app.run(['db', 'blank-state', 'dump']);

    expect(exitCode).toBe(ExitCode.Ok);
    expect(handle).toHaveBeenCalledWith({});
    expect(JSON.parse(stdout.text)).toEqual({ restored: true });
  });

  it('should reject a nested group without its command', async () => {
    const { app, stderr, connections } = setUp({
      ...listThings(jest.fn()),
      command: ['db', 'blank-state', 'dump'],
      request: z.object({}).strict(),
    });

    const exitCode = await app.run(['db', 'blank-state']);

    expect(exitCode).toBe(ExitCode.Validation);
    expect(JSON.parse(stderr.text).error.code).toBe('usage.invalid');
    expect(connections.open).not.toHaveBeenCalled();
  });

  it('should restore console methods after the command', async () => {
    const original = console.log;
    const { app } = setUp(listThings(jest.fn().mockResolvedValue([])));

    await app.run(['things', 'list', ...request({ name: 'a' })]);

    expect(console.log).toBe(original);
  });
});
