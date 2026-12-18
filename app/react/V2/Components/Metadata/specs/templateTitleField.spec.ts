import { templateTitleField } from '../templateTitleField.js';

describe('templateTitleField', () => {
  it('uses the template title label and template context', () => {
    expect(
      templateTitleField({
        _id: 'tpl',
        commonProperties: [{ name: 'title', label: 'Case name' }],
      })
    ).toEqual({ label: 'Case name', context: 'tpl' });
  });

  it('falls back to the system title when the template has no title label', () => {
    expect(templateTitleField(undefined)).toEqual({ label: 'Title', context: 'System' });
    expect(templateTitleField({ _id: 'tpl' })).toEqual({ label: 'Title', context: 'System' });
  });
});
