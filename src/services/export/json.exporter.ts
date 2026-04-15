import { writeJsonFile } from '@utils/file';

export const jsonExporter = {
  export: <T>(path: string, payload: T) => writeJsonFile(path, payload)
};
