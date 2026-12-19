import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { santa } from './functions/draw/resource';

defineBackend({ auth, data, santa });
