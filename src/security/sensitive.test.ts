import { describe, expect, it } from 'vitest';
import { isSensitivePath, scanSensitiveContent, sensitiveFileWarning } from './sensitive';

describe('isSensitivePath', () => {
  it.each([
    ['.env', true],
    ['.env.local', true],
    ['.git-credentials', true],
    ['.netrc', true],
    ['key.pem', true],
    ['id_rsa', true],
    ['id_ed25519', true],
    ['credentials', true],
    ['secret', true],
    ['normal.txt', false],
    ['readme.md', false],
  ])('%s -> %s', (filePath, expected) => {
    expect(isSensitivePath(filePath)).toBe(expected);
  });

  it('matches .key, .pem, .crt extensions', () => {
    expect(isSensitivePath('server.key')).toBe(true);
    expect(isSensitivePath('cert.pem')).toBe(true);
    expect(isSensitivePath('cert.crt')).toBe(true);
  });

  it('matches id_rsa / id_ed25519 in filename', () => {
    expect(isSensitivePath('~/.ssh/id_rsa')).toBe(true);
    expect(isSensitivePath('id_ed25519')).toBe(true);
  });

  it('matches credentials / secret in filename', () => {
    expect(isSensitivePath('db.credentials')).toBe(true);
    expect(isSensitivePath('my_secret.key')).toBe(true);
  });

  it('returns false for normal file', () => {
    expect(isSensitivePath('src/main.ts')).toBe(false);
    expect(isSensitivePath('README.md')).toBe(false);
  });
});

describe('scanSensitiveContent', () => {
  it('matches PEM private key block as error', () => {
    const result = scanSensitiveContent('-----BEGIN RSA PRIVATE KEY-----\nMIIEogIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----');
    expect(result.sensitive).toBe(true);
    expect(result.matches.some((m) => m.ruleId === 'sensitive.private-key' && m.severity === 'error')).toBe(true);
  });

  it('matches API key=value as warning', () => {
    const result = scanSensitiveContent('api_key=sk-1234567890abcdef');
    expect(result.matches.some((m) => m.severity === 'warning')).toBe(true);
  });

  it('matches AWS key (AKIA...) as error', () => {
    const result = scanSensitiveContent('AKIAIOSFODNN7EXAMPLE');
    expect(result.matches.some((m) => m.ruleId === 'sensitive.aws-key' && m.severity === 'error')).toBe(true);
  });

  it('matches GitHub token (ghp_...) as error', () => {
    const result = scanSensitiveContent('ghp_1234567890abcdef1234567890abcdef12345678');
    expect(result.matches.some((m) => m.ruleId === 'sensitive.github-token' && m.severity === 'error')).toBe(true);
  });

  it('matches OpenAI key (sk-...) as error', () => {
    const result = scanSensitiveContent('sk-1234567890abcdef1234567890');
    expect(result.matches.some((m) => m.ruleId === 'sensitive.openai-key' && m.severity === 'error')).toBe(true);
  });

  it('returns no matches for normal text', () => {
    const result = scanSensitiveContent('const x = 42;\nconsole.log("hello");');
    expect(result.sensitive).toBe(false);
    expect(result.matches).toEqual([]);
  });
});

describe('sensitiveFileWarning', () => {
  it('returns warning message for sensitive path', () => {
    const message = sensitiveFileWarning('.env');
    expect(message).toBe('This file (.env) may contain secrets or credentials. Avoid committing it to version control.');
  });

  it('returns null for non-sensitive path', () => {
    expect(sensitiveFileWarning('README.md')).toBeNull();
    expect(sensitiveFileWarning('src/main.ts')).toBeNull();
  });
});
