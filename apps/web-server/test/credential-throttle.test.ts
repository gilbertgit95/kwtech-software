import 'reflect-metadata';
import { CREDENTIAL_SURFACE_METADATA } from '@kwtech/module-kit';
import { Body, Controller, HttpCode, type INestApplication, Post, SetMetadata } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { credentialSubject } from '../src/auth/credential-subject.js';

/*
 * #285: the scope is read from env at request time, so the test switches it
 * through this mutable stand-in rather than re-importing the app's config.
 */
const settings = { THROTTLE_CREDENTIAL_SCOPE: 'address' as 'address' | 'address_and_account' };
jest.mock('../src/config/env.js', () => ({ env: settings }));

// Imported AFTER the mock, so the guard reads `settings`.
const { CredentialThrottlerGuard } = jest.requireActual<typeof import('../src/auth/credential-throttler.guard.js')>(
  '../src/auth/credential-throttler.guard.js',
);

/** A guessing surface named like AuthController's: marked, so the guard puts it on the credential buckets. */
@Controller()
class FakeSignInController {
  @Post('signin')
  @HttpCode(200)
  @SetMetadata(CREDENTIAL_SURFACE_METADATA, 'test sign-in')
  signIn(@Body() _body: { identifier: string }): { ok: true } {
    return { ok: true };
  }
}

describe('the credential buckets (#285)', () => {
  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([
          { name: 'default', ttl: 60_000, limit: 1_000 },
          { name: 'credential', ttl: 60_000, limit: 3 },
          { name: 'credential_shared', ttl: 60_000, limit: 7 },
        ]),
      ],
      controllers: [FakeSignInController],
      providers: [{ provide: APP_GUARD, useClass: CredentialThrottlerGuard }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });
  afterAll(() => app.close());

  // Each case uses its own names, and the shared count carries over, so the cases are in order.
  const signIn = async (identifier: string): Promise<number> =>
    (
      await fetch(`${base}/signin`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier }),
      })
    ).status;

  it('⚠ in `address` scope (the default), one address shares ONE tight allowance', async () => {
    settings.THROTTLE_CREDENTIAL_SCOPE = 'address';
    expect([await signIn('a1'), await signIn('b1'), await signIn('c1')]).toEqual([200, 200, 200]);
    expect(await signIn('d1')).toBe(429);
  });

  it('⚠ in `address_and_account` scope, one person’s mistakes are theirs: others still sign in', async () => {
    settings.THROTTLE_CREDENTIAL_SCOPE = 'address_and_account';
    // Ana mistypes until she is held…
    expect([await signIn('ana'), await signIn('ANA '), await signIn('Ana')]).toEqual([200, 200, 200]);
    expect(await signIn('ana')).toBe(429);
    // …and Ben, behind the same address, is not.
    expect(await signIn('ben')).toBe(200);
  });

  it('still bounds the ADDRESS: a new made-up name every try meets the shared ceiling', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 4; i += 1) statuses.push(await signIn(`made-up-${i}`));
    // 7 shared in all: ana×3 (+ the refused 4th) and ben counted already, so the made-up ones reach it.
    expect(statuses).toContain(429);
  });
});

describe('whose guess it is', () => {
  it('names the account typed, trimmed and lower-cased, so changing the case buys nothing', () => {
    expect(credentialSubject('signIn', { identifier: ' Ana@Shop.PH ' }, undefined)).toBe('account:ana@shop.ph');
    expect(credentialSubject('forgotPassword', { email: 'ana@shop.ph' }, undefined)).toBe('account:ana@shop.ph');
  });
  it('uses the proven account on a session (2FA, change password)', () => {
    expect(credentialSubject('verifyMfa', { code: '123456' }, 'user-1')).toBe('user:user-1');
    expect(credentialSubject('changePassword', {}, undefined)).toBeNull();
  });
  it('names nothing it cannot read, which then counts by address alone', () => {
    expect(credentialSubject('signIn', {}, undefined)).toBeNull();
    expect(credentialSubject('signIn', { identifier: '   ' }, undefined)).toBeNull();
    expect(credentialSubject('openQueueDisplay', { code: 'x' }, undefined)).toBeNull();
  });
});
