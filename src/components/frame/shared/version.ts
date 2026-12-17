/** The version as the reader sees it, in every part of the shell: "Versie 2.4.1". */
export const versionText = (version: string): string => `Versie ${version.replace(/^v/, '')}`
