import data from './portfolio.json';
import type { PortfolioConfig } from './types';

export const config: PortfolioConfig = data;

export function asset(path: string): string {
  return new URL(import.meta.env.BASE_URL + path, document.baseURI).href;
}
