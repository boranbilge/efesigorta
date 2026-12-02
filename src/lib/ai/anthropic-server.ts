/**
 * Anthropic (Claude) sunucu istemcisi — yalnızca API route'larından import edin.
 * ANTHROPIC_API_KEY tanımlı değilse istemci oluşturulmaz; çağıran taraf
 * isClaudeConfigured() ile kontrol edip zarif fallback göstermelidir.
 */

import Anthropic from "@anthropic-ai/sdk";

export const CLAUDE_MODEL = "claude-opus-4-8";

let _client: Anthropic | null = null;

export function isClaudeConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function getClaudeClient(): Anthropic {
  if (!_client) {
    _client = new Anthropic();
  }
  return _client;
}
