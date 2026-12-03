import { Template } from '#errors';

describe('Template', () => {
  it('should replace each placeholder with its param', () => {
    expect(
      Template.interpolate('The username "{username}" has {count} groups', {
        username: 'joao',
        count: 3,
      })
    ).toBe('The username "joao" has 3 groups');
  });

  it('should replace every occurrence of the same placeholder', () => {
    expect(Template.interpolate('{name} and {name}', { name: 'a' })).toBe('a and a');
  });

  it('should leave placeholders without a param untouched', () => {
    expect(Template.interpolate('Missing {value}', {})).toBe('Missing {value}');
  });

  it('should return the template as is when there are no params', () => {
    expect(Template.interpolate('Cannot remove the last remaining admin')).toBe(
      'Cannot remove the last remaining admin'
    );
  });
});
