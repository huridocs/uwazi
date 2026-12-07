import { AvailableLanguagesQueryServiceFactory } from '#api/core/infrastructure/factories/AvailableLanguagesQueryServiceFactory.js';
import { createServerLanguagesService } from '../ServerLanguagesService.js';

jest.mock('#api/core/infrastructure/factories/AvailableLanguagesQueryServiceFactory.ts', () => ({
  AvailableLanguagesQueryServiceFactory: { default: jest.fn() },
}));

const mockExecute = jest.fn();
jest.mocked(AvailableLanguagesQueryServiceFactory.default).mockReturnValue({
  execute: mockExecute,
} as never);

const ctx = { headers: { cookie: 'session=1' } };
const service = createServerLanguagesService(ctx);

describe('ServerLanguagesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AvailableLanguagesQueryServiceFactory.default).mockReturnValue({
      execute: mockExecute,
    } as never);
  });

  it('getAll returns available languages from the query service', async () => {
    const languages = [{ key: 'en', label: 'English', translationAvailable: true }];
    mockExecute.mockResolvedValue(languages);

    const [data, error] = await service.getAll();

    expect(mockExecute).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual(languages);
  });

  it('addLanguage returns not implemented', async () => {
    const [data, error] = await service.addLanguage([{ key: 'es', label: 'Spanish' }]);

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });

  it('deleteLanguage returns not implemented', async () => {
    const [data, error] = await service.deleteLanguage('es');

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
