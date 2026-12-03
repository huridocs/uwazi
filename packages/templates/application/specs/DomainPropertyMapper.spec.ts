import { ApplicationError, ValidationError } from '#errors';
import { Property } from '#api/core/domain/template/Property.js';
import { PropertyFactory } from '#api/core/domain/template/PropertyFactory.js';
import { DomainPropertyMapper } from '../DomainPropertyMapper.js';

class IncompleteProperty extends ApplicationError {
  constructor() {
    super({ code: 'property.incomplete', template: 'incomplete' });
  }
}

describe('DomainPropertyMapper', () => {
  const toDomain = () =>
    DomainPropertyMapper.toDomain({ label: 'Country', type: 'select' }, { keepName: false });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    { name: 'ApplicationError', error: new IncompleteProperty() },
    { name: 'ValidationError', error: new ValidationError([]) },
  ])('should fall back to a plain property when the factory throws $name', ({ error }) => {
    jest.spyOn(PropertyFactory, 'create').mockImplementation(() => {
      throw error;
    });

    expect(toDomain()).toBeInstanceOf(Property);
    expect(toDomain().name).toBe('country');
  });

  it('should rethrow an unexpected error', () => {
    const bug = new TypeError('bug');
    jest.spyOn(PropertyFactory, 'create').mockImplementation(() => {
      throw bug;
    });

    expect(toDomain).toThrow(bug);
  });
});
