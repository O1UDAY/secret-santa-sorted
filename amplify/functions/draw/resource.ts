import { defineFunction } from '@aws-amplify/backend';

export const santa = defineFunction({
  name: 'santa',
  entry: './handler.ts',
  timeoutSeconds: 30,
  resourceGroupName: 'data',
});
