export function notionBodyToText(src: string): string;
export function aboutFromRow(row: { hook?: string; outline?: string; content?: string }): string;
export function buildDescriptions(pages: { id: string; hook?: string; outline?: string; content?: string }[]): Record<string, string>;
export function buildFile(
  pages: { id: string; hook?: string; outline?: string; content?: string }[],
  source?: string,
): { source: string; descriptions: Record<string, string> };
