export const isLoopbackAddress = (address = '') =>
  address === '::1'
  || address === '127.0.0.1'
  || address.startsWith('127.')
  || address.startsWith('::ffff:127.');
