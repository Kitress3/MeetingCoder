import { writeTextFile } from '@utils/file';

export const markdownExporter = {
  export: (path: string, markdown: string) => writeTextFile(path, markdown)
};
