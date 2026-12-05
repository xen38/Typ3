import { describe, it, expect } from 'vitest';
import { isSensitivePath, scanSensitiveContent, sensitiveFileWarning } from '../../src/security/sensitive';

describe('isSensitivePath', () => {
  it('flags .env files', () => {
    expect(isSensitivePath('.env')).toBe(true);
    expect(isSensitivePath('/home/user/.env')).toBe(true);
  });

  it('flags environment variants', () => {
    expect(isSensitivePath('.env.production')).toBe(true);
    expect(isSensitivePath('.env.local')).toBe(true);
  });

  it('flags private keys and certs', () => {
    expect(isSensitivePath('id_rsa')).toBe(true);
    expect(isSensitivePath('server.key')).toBe(true);
    expect(isSensitivePath('cert.pem')).toBe(true);
  });

  it('flags credentials and secrets in filename', () => {
    expect(isSensitivePath('.git-credentials')).toBe(true);
    expect(isSensitivePath('aws_credentials')).toBe(true);
    expect(isSensitivePath('secrets.json')).toBe(true);
  });

  it('does not flag normal files', () => {
    expect(isSensitivePath('README.md')).toBe(false);
    expect(isSensitivePath('package.json')).toBe(false);
    expect(isSensitivePath('notes.txt')).toBe(false);
  });
});

describe('scanSensitiveContent', () => {
  it('detects PEM private key blocks', () => {
    const result = scanSensitiveContent('-----BEGIN RSA PRIVATE KEY-----\nMIIEogIBAAKCAQEA\n-----END RSA PRIVATE KEY-----');
    expect(result.sensitive).toBe(true);
    expect(result.matches.some((m) => m.ruleId === 'sensitive.private-key')).toBe(true);
  });

  it('detects AWS access key IDs', () => {
    const result = scanSensitiveContent('AKIAIOSFODNN7EXAMPLE');
    expect(result.sensitive).toBe(true);
    expect(result.matches.some((m) => m.ruleId === 'sensitive.aws-key')).toBe(true);
  });

  it('detects GitHub tokens', () => {
    const result = scanSensitiveContent('ghp_1234567890abcdef1234567890abcdef12345678');
    expect(result.sensitive).toBe(true);
    expect(result.matches.some((m) => m.ruleId === 'sensitive.github-token')).toBe(true);
  });

  it('detects generic secrets', () => {
    const result = scanSensitiveContent('password=s3cr3t');
    expect(result.sensitive).toBe(true);
    expect(result.matches.some((m) => m.ruleId === 'sensitive.secret-value')).toBe(true);
  });

  it('detects API keys', () => {
    const result = scanSensitiveContent('api_key=abc123def456');
    expect(result.sensitive).toBe(true);
    expect(result.matches.some((m) => m.ruleId === 'sensitive.secret-value')).toBe(true);
  });

  it('does not flag normal content', () => {
    const result = scanSensitiveContent('Hello world, this is just normal text.');
    expect(result.sensitive).toBe(false);
    expect(result.matches).toEqual([]);
  });
});

describe('sensitiveFileWarning', () => {
  it('returns null for non-sensitive files', () => {
    expect(sensitiveFileWarning('README.md')).toBeNull();
  });

  it('returns a warning message for sensitive files', () => {
    const msg = sensitiveFileWarning('.env');
    expect(msg).not.toBeNull();
    expect(msg!).toContain('.env');
  });
});
