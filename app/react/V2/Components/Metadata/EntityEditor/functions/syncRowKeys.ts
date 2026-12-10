import uniqueID from '#shared/uniqueID.js';

const syncRowKeys = (keys: string[], length: number) => {
  while (keys.length < length) {
    keys.push(uniqueID());
  }
  if (keys.length > length) {
    keys.length = length;
  }
  return keys;
};

export { syncRowKeys };
