import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { santa } from '../functions/draw/resource';

/**
 * Privacy design: the tables are reachable ONLY by the `santa` Lambda.
 * The browser calls one authenticated mutation, and the Lambda decides what each
 * caller may see. Nobody, organiser included, can read another person's pair.
 */
const schema = a
  .schema({
    Group: a.model({
      name: a.string().required(),
      budget: a.string(),
      ownerId: a.string().required(),
      status: a.string().required(), // 'open' | 'drawn'
    }).authorization((allow) => [allow.owner().to(['read'])]),
    Member: a.model({
      groupId: a.string().required(),
      userId: a.string().required(),
      name: a.string().required(),
      wishlist: a.string(),
    }).authorization((allow) => [allow.owner().to(['read'])]),
    Exclusion: a.model({
      groupId: a.string().required(),
      memberA: a.string().required(),
      memberB: a.string().required(),
    }).authorization((allow) => [allow.owner().to(['read'])]),
    Assignment: a.model({
      groupId: a.string().required(),
      giverId: a.string().required(),
      recipientId: a.string().required(),
      changed: a.boolean(),
    }).authorization((allow) => [allow.owner().to(['read'])]),
    Message: a.model({
      groupId: a.string().required(),
      giverId: a.string().required(),
      recipientId: a.string().required(),
      fromGiver: a.boolean().required(),
      text: a.string().required(),
    }).authorization((allow) => [allow.owner().to(['read'])]),
    santa: a
      .mutation()
      .arguments({ action: a.string().required(), payload: a.string() })
      .returns(a.string())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(santa)),
  })
  // The santa Lambda reads and writes every table (IAM). Records it creates have no
  // owner, so the per-model owner() rules above mean no signed-in user can read them directly.
  .authorization((allow) => [allow.resource(santa)]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool' },
});
