import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'aws-shorts',
  access: (allow) => ({
    // Each user can only access files under their own identity ID.
    'videos/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete'])
    ],
    'assets/*': [
      allow.entity('identity').to(['read'])
    ]
  }),
});
