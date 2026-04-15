import type { SummaryStyle } from '@shared/types/settings';
import * as OpenCC from 'opencc-js';

const OLLAMA_URL = 'http://127.0.0.1:11434/api/generate';
const OLLAMA_CHAT_URL = 'http://127.0.0.1:11434/api/chat';
const OLLAMA_TIMEOUT_MS = 3 * 60 * 1000;
const OLLAMA_EMPTY_RESPONSE_RETRIES = 1;
const toSimplifiedChinese = OpenCC.Converter({ from: 'twp', to: 'cn' });

type OllamaGenerateResponse = {
  response?: string;
  thinking?: string;
  done?: boolean;
  error?: string;
};

type OllamaChatResponse = {
  message?: {
    content?: string;
  };
  done?: boolean;
  error?: string;
};

const buildOllamaError = (message: string): Error => {
  return new Error(
    `${message} Make sure Ollama is installed, running locally, and that the selected model has been pulled.`
  );
};

export const generateWithOllama = async (
  model: string,
  prompt: string,
  style: SummaryStyle,
  options?: {
    maxTokens?: number;
  }
): Promise<string> => {
  for (let attempt = 0; attempt <= OLLAMA_EMPTY_RESPONSE_RETRIES; attempt += 1) {
    let response: Response;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), OLLAMA_TIMEOUT_MS);

    try {
      response = await fetch(OLLAMA_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          prompt,
          stream: false,
          think: false,
          options: {
            temperature: style === 'developer_spec' ? 0.15 : 0.2,
            num_predict: options?.maxTokens ?? 256
          }
        })
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown Ollama connection failure.';
      const message =
        error instanceof Error && error.name === 'AbortError'
          ? `Ollama request timed out after ${Math.round(OLLAMA_TIMEOUT_MS / 1000)} seconds.`
          : `Ollama is unavailable at ${OLLAMA_URL}. ${detail}`;
      throw buildOllamaError(message);
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const detail = await response.text();
      throw buildOllamaError(`Ollama request failed (${response.status}). ${detail}`);
    }

    const payload = (await response.json()) as OllamaGenerateResponse;
    const text = payload.response?.trim();

    if (text) {
      return toSimplifiedChinese(text);
    }

    const chatController = new AbortController();
    const chatTimeout = setTimeout(() => chatController.abort(), OLLAMA_TIMEOUT_MS);
    try {
      const chatResponse = await fetch(OLLAMA_CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: chatController.signal,
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          options: {
            temperature: style === 'developer_spec' ? 0.15 : 0.2,
            num_predict: options?.maxTokens ?? 256
          },
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ]
        })
      });

      if (!chatResponse.ok) {
        const detail = await chatResponse.text();
        throw buildOllamaError(`Ollama chat request failed (${chatResponse.status}). ${detail}`);
      }

      const chatPayload = (await chatResponse.json()) as OllamaChatResponse;
      const chatText = chatPayload.message?.content?.trim();
      if (chatText) {
        console.info('[summary] recovered empty generate response via chat fallback', {
          model,
          promptLength: prompt.length,
          hadThinking: Boolean(payload.thinking?.trim())
        });
        return toSimplifiedChinese(chatText);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw buildOllamaError(
          `Ollama chat fallback timed out after ${Math.round(OLLAMA_TIMEOUT_MS / 1000)} seconds.`
        );
      }
      if (error instanceof Error && error.message.includes('Make sure Ollama is installed')) {
        throw error;
      }
      console.warn('[summary] ollama chat fallback failed', {
        model,
        promptLength: prompt.length,
        detail: error instanceof Error ? error.message : 'Unknown chat fallback failure.'
      });
    } finally {
      clearTimeout(chatTimeout);
    }

    if (attempt < OLLAMA_EMPTY_RESPONSE_RETRIES) {
      console.warn('[summary] ollama empty response, retrying', {
        attempt: attempt + 1,
        model,
        promptLength: prompt.length,
        hadThinking: Boolean(payload.thinking?.trim())
      });
      continue;
    }

    throw buildOllamaError('Ollama returned an empty response.');
  }

  throw buildOllamaError('Ollama returned an empty response.');
};
