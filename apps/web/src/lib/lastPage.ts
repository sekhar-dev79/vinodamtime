/** The page a game was opened from, so leaving it leads back there */
let page = '/games';
export const rememberPage = (path: string): void => {
  if (!/^\/(solo\/|rooms\/|join\/|results\/|signup|login)/.test(path)) page = path;
};
export const lastPage = (): string => page;
