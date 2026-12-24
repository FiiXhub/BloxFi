declare module '@whiskeysockets/baileys' {
  import type { EventEmitter } from 'events';
  import type { Logger } from 'pino';

  export interface AuthenticationCreds {
    noiseKey: KeyPair;
    pairingEphemeralKeyPair: KeyPair;
    signedIdentityKey: KeyPair;
    signedPreKey: SignedKeyPair;
    registrationId: number;
    advSecretKey: string;
    nextPreKeyId: number;
    firstUnuploadedPreKeyId: number;
    accountSyncCounter: number;
    accountSettings: AccountSettings;
    deviceId: string;
    phoneId: string;
    identityId: Buffer;
    registered: boolean;
    backupToken: Buffer;
    registration: Registration;
    pairingCode: string | undefined;
    lastPropHash: string | undefined;
    routingInfo: Buffer | undefined;
    me?: Contact;
    account?: proto.IADVSignedDeviceIdentity;
    signalIdentities?: SignalIdentity[];
    myAppStateKeyId?: string;
    firstAppStateSyncDone?: boolean;
    serverHasPreKeys?: boolean;
  }

  export interface KeyPair { public: Uint8Array; private: Uint8Array; }
  export interface SignedKeyPair { keyPair: KeyPair; signature: Uint8Array; keyId: number; timestampS?: number; }
  export interface SignalIdentity { identifier: { name: string; deviceId: number }; identifierKey: Buffer; }
  export interface AccountSettings { unarchiveChats: boolean; defaultDisappearingMode?: { ephemeralExpiration: number; ephemeralSettingTimestamp: number; }; }
  export interface Contact { id: string; name?: string; notify?: string; verifiedName?: string; imgUrl?: string | null; status?: string; }
  export interface Registration { registrationId: number; }

  export namespace proto {
    interface IWebMessageInfo {
      key: IMessageKey;
      message?: IMessage | null;
      messageTimestamp?: number | Long | null;
      status?: number | null;
      pushName?: string | null;
      participant?: string | null;
      messageStubType?: number | null;
      fromMe?: boolean | null;
    }
    interface IMessageKey {
      remoteJid?: string | null;
      fromMe?: boolean | null;
      id?: string | null;
      participant?: string | null;
    }
    interface IMessage {
      conversation?: string | null;
      extendedTextMessage?: IExtendedTextMessage | null;
    }
    interface IExtendedTextMessage {
      text?: string | null;
      contextInfo?: IContextInfo | null;
    }
    interface IContextInfo {
      quotedMessageId?: string | null;
      stachedQuotedMessage?: unknown;
    }
    interface IADVSignedDeviceIdentity { [key: string]: unknown; }
  }

  export interface WASocket {
    ev: BaileysEventEmitter;
    user?: { id: string; name?: string; };
    sendMessage(jid: string, content: { text: string }, options?: unknown): Promise<proto.IWebMessageInfo | undefined>;
    groupFetchAllParticipating(): Promise<Record<string, { subject: string; participants: unknown[] }>>;
    requestPairingCode(phoneNumber: string): Promise<string>;
    logout(): Promise<void>;
    end(error: Error | undefined): void;
  }

  export interface BaileysEventEmitter extends EventEmitter {
    on(event: 'connection.update', listener: (update: Partial<ConnectionState>) => void): this;
    on(event: 'creds.update', listener: (creds: AuthenticationCreds) => void): this;
    on(event: 'messages.upsert', listener: (data: { messages: proto.IWebMessageInfo[]; type: string }) => void): this;
    off(event: string, listener: (...args: unknown[]) => void): this;
  }

  export interface ConnectionState {
    connection: 'open' | 'connecting' | 'close';
    lastDisconnect?: { error: Error; date: Date };
    qr?: string;
    isNewLogin?: boolean;
    receivedPendingNotifications?: boolean;
  }

  export enum DisconnectReason {
    badSession = 500,
    connectionClosed = 428,
    connectionLost = 408,
    connectionReplaced = 440,
    loggedOut = 401,
    multideviceMismatch = 411,
    forbidden = 403,
    restartRequired = 515,
    unavailableService = 503,
  }

  export interface WASocketConfig {
    auth: { creds: AuthenticationCreds; keys: unknown };
    logger?: Logger;
    printQRInTerminal?: boolean;
    browser?: [string, string, string];
    connectTimeoutMs?: number;
    defaultQueryTimeoutMs?: number;
    keepAliveIntervalMs?: number;
    markOnlineOnConnect?: boolean;
    syncFullHistory?: boolean;
  }

  export function makeWASocket(config: WASocketConfig): WASocket;
  export function useMultiFileAuthState(folder: string): Promise<{ state: unknown; saveCreds: () => Promise<void> }>;
}

declare module '@hapi/boom' {
  export class Boom extends Error {
    output: { statusCode: number; payload: unknown };
    constructor(message?: string, options?: { statusCode?: number; data?: unknown });
  }
}
