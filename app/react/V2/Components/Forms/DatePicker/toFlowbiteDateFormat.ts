const toFlowbiteDateFormat = (dateFormat?: string) =>
  dateFormat?.replace(/YYYY/g, 'yyyy').replace(/DD/g, 'dd').toLowerCase();

export { toFlowbiteDateFormat };
