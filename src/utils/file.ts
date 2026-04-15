import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const ensureDir = async (path: string): Promise<void> => {
  await mkdir(path, { recursive: true });
};

export const readJsonFile = async <T>(path: string, fallback: T): Promise<T> => {
  try {
    const content = await readFile(path, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return fallback;
  }
};

export const writeJsonFile = async <T>(path: string, payload: T): Promise<void> => {
  await ensureDir(dirname(path));
  await writeFile(path, JSON.stringify(payload, null, 2), 'utf-8');
};

export const writeTextFile = async (path: string, content: string): Promise<void> => {
  await ensureDir(dirname(path));
  await writeFile(path, content, 'utf-8');
};

export const writeBufferFile = async (path: string, content: Uint8Array): Promise<void> => {
  await ensureDir(dirname(path));
  await writeFile(path, content);
};

export const readTextFile = async (path: string, fallback = ''): Promise<string> => {
  try {
    return await readFile(path, 'utf-8');
  } catch {
    return fallback;
  }
};

export const pathExists = async (path: string): Promise<boolean> => {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
};

export const listDirectories = async (path: string): Promise<string[]> => {
  try {
    const entries = await readdir(path, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return [];
  }
};

export const removeDir = async (path: string): Promise<void> => {
  await rm(path, { recursive: true, force: true });
};
