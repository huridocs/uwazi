type TemplateTitleSource = {
  _id?: string;
  commonProperties?: readonly { name: string; label: string }[];
};

const templateTitleField = (
  template: TemplateTitleSource | undefined
): { label: string; context: string } => {
  const title = template?.commonProperties?.find(property => property.name === 'title');
  if (!template?._id || !title?.label) {
    return { label: 'Title', context: 'System' };
  }
  return { label: title.label, context: template._id };
};

export { templateTitleField };
export type { TemplateTitleSource };
