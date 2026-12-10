const dateFormatPlaceholder = (dateFormat = 'dd/MM/yyyy'): string =>
  dateFormat
    .replace(/Y/g, 'y')
    .replace(/D/g, 'd')
    .replace(/([dmy]+)/gi, token => token.toLowerCase())
    .replace(/([/\-.])/g, ' $1 ');

export { dateFormatPlaceholder };
