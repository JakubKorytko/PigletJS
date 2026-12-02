/** Collects the PascalCase component tags used in an HTML string */
export function extractComponentTagsFromString(html: string): string[];

/** Converts a string to PascalCase format */
export function toPascalCase(str: string): string;

/** Converts a string to kebab-case format */
export function toKebabCase(str: string): string;

/** Registry name of a component source file; `index` takes the name of its directory unless that is a reserved directory name */
export function componentSourceName(
  fileBase: string,
  directoryBase?: string,
): string;
