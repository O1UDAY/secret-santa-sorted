import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../amplify/data/resource';

export type View = {
  code: string;
  name: string;
  budget?: string | null;
  status: 'open' | 'drawn';
  isOwner: boolean;
  me: string;
  members: { id: string; name: string }[];
  exclusions: { id: string; a: string; b: string; aId: string; bId: string }[];
  myWishlist: string;
  myRecipient: { name: string; wishlist: string } | null;
  myRecipientChanged: boolean;
  drawReady: boolean;
};

let client: ReturnType<typeof generateClient<Schema>> | undefined;

export async function santa(action: string, payload: Record<string, unknown> = {}): Promise<View> {
  client ??= generateClient<Schema>();
  const { data, errors } = await client.mutations.santa({ action, payload: JSON.stringify(payload) });
  if (errors?.length) throw new Error(errors[0].message);
  return JSON.parse(data as string) as View;
}

export type MyGroup = { code: string; name: string; status: string; isOwner: boolean };

export async function myGroups(): Promise<MyGroup[]> {
  client ??= generateClient<Schema>();
  const { data, errors } = await client.mutations.santa({ action: 'mine', payload: '{}' });
  if (errors?.length) throw new Error(errors[0].message);
  return JSON.parse(data as string) as MyGroup[];
}

export type ChatLine = { from: 'me' | 'santa' | 'giftee'; text: string; at: string };
export type Chat = { asSanta: ChatLine[]; asGiftee: ChatLine[]; giftee: string | null };

export async function chat(action: 'chat_get' | 'chat_send', payload: Record<string, unknown>): Promise<Chat> {
  client ??= generateClient<Schema>();
  const { data, errors } = await client.mutations.santa({ action, payload: JSON.stringify(payload) });
  if (errors?.length) throw new Error(errors[0].message);
  return JSON.parse(data as string) as Chat;
}
