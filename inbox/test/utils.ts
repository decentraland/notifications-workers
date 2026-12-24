import { computeAddress, createUnsafeIdentity } from '@dcl/crypto/dist/crypto'
import { Authenticator, type AuthChain } from '@dcl/crypto'
import { NotificationType, SubscriptionDetails } from '@dcl/schemas'
import { getAuthHeaders as buildAuthHeaders, getSignedAuthHeaders, type Identity } from '@dcl/test-helpers'
import { IFetchComponent } from '@dcl/core-commons'
import { getPublicKey } from '@noble/secp256k1'
import { hexToBytes } from 'eth-connect'
import { makeId } from '../src/logic/utils'
import { NotificationDb } from '@notifications/common'

export { getIdentity } from '@dcl/test-helpers'
export type { Identity } from '@dcl/test-helpers'

/**
 * `@dcl/test-helpers` resolves its own (older) copy of `@dcl/crypto`, so the `AuthLink` union it
 * types `getAuthHeaders` against differs from this package's by enum members only -- the runtime
 * chain is the same ADR-44 shape. Wrap it once so every spec signs with this package's `AuthChain`
 * without repeating the bridge at each call site.
 */
export function getAuthHeaders(
  method: string,
  path: string,
  metadata: Record<string, any>,
  chainProvider: (payload: string) => AuthChain
): Record<string, string> {
  return buildAuthHeaders(method, path, metadata, chainProvider as Parameters<typeof buildAuthHeaders>[3])
}

export async function getIdentityFromPrivateKey(privateKey: string): Promise<Identity> {
  const publicKey = getPublicKey(hexToBytes(privateKey)).slice(1)
  const address = computeAddress(publicKey)

  const ephemeralIdentity = createUnsafeIdentity()

  const identity = {
    privateKey: privateKey,
    publicKey: Buffer.from(publicKey).toString('hex'),
    address
  }

  const authChain = await Authenticator.initializeAuthChain(address, ephemeralIdentity, 10, async (message) =>
    Authenticator.createSignature(identity, message)
  )
  // `authChain` is built with this package's `@dcl/crypto`; bridge it to the `Identity` shape typed
  // against the copy `@dcl/test-helpers` resolves (same ADR-44 runtime chain, differing enum only).
  return { authChain: authChain as Identity['authChain'], realAccount: identity, ephemeralIdentity }
}

export function makeRequest(
  localFetch: IFetchComponent,
  path: string,
  identity: Identity,
  options: any = {},
  metadata: Record<string, any> = {}
) {
  const url = new URL(path, 'http://localhost')

  return localFetch.fetch(path, {
    method: 'GET',
    redirect: 'manual',
    ...options,
    headers: {
      ...getSignedAuthHeaders(options.method || 'GET', url.pathname, metadata, identity)
    }
  })
}

export function randomNotification(address: string | undefined): NotificationDb {
  return {
    id: '',
    event_key: 'some-event-key-' + Math.random(),
    type: 'test',
    address: address?.toLowerCase(),
    metadata: {
      test: `This is a test at ${new Date().toISOString()}`
    },
    timestamp: Date.now(),
    created_at: Date.now(),
    updated_at: Date.now()
  }
}

export function randomSubscriptionDetails(): SubscriptionDetails {
  const details = {
    ignore_all_email: Math.random() > 0.5,
    ignore_all_in_app: Math.random() > 0.5,
    message_type: {}
  }
  for (const type of Object.values(NotificationType)) {
    details.message_type[type] = {
      email: Math.random() > 0.5,
      in_app: Math.random() > 0.5
    }
  }

  return details as SubscriptionDetails
}

export function randomEmail(): string {
  return `${makeId(8)}@${makeId(8)}.com`
}
